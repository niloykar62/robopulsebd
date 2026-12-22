"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Github, Linkedin, Youtube, Facebook, Globe,
  MessageSquare, Users, Rocket,
} from "lucide-react";
import { collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { getOrCreateConversation } from "@/lib/messages";
import { subscribeMyShowcase } from "@/lib/showcase";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

const SOCIAL_ICONS = { github: Github, linkedin: Linkedin, youtube: Youtube, facebook: Facebook, website: Globe };
const SOCIAL_LABELS = { github: "GitHub", linkedin: "LinkedIn", youtube: "YouTube", facebook: "Facebook", website: "Website" };

export default function ProfilePage() {
  const { username } = useParams();
  const router = useRouter();
  const { user, profile: myProfile } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState(null);
  const [showcasePosts, setShowcasePosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dmBusy, setDmBusy] = useState(false);

  // Load profile by username
  useEffect(() => {
    if (!username) return;
    // If viewing own profile, redirect to settings
    if (myProfile?.username === username) { router.replace("/settings"); return; }

    getDocs(query(collection(db, "profiles"), where("username", "==", username), limit(1)))
      .then((snap) => {
        if (snap.empty) { setLoading(false); return; }
        const p = { id: snap.docs[0].id, ...snap.docs[0].data() };
        // Respect privacy setting
        if (p.privacy?.profileVisibility === "private" && p.uid !== user?.uid) {
          setProfile(null);
          setLoading(false);
          return;
        }
        setProfile(p);
        setLoading(false);
      });
  }, [username, myProfile?.username, user?.uid, router]);

  // Load their showcase posts
  useEffect(() => {
    if (!profile?.uid) return;
    return subscribeMyShowcase(profile.uid, (posts) => setShowcasePosts(posts.slice(0, 6)));
  }, [profile?.uid]);

  async function startDM() {
    if (!user || !profile) return;
    setDmBusy(true);
    try {
      const convId = await getOrCreateConversation({ uid: user.uid }, myProfile, profile.uid, profile);
      router.push(`/messages/${convId}`);
    } catch (e) {
      toast.error(friendlyError(e));
      setDmBusy(false);
    }
  }

  if (loading) return <Spinner full label="Loading profile…" />;

  if (!profile) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <p className="font-display text-xl font-bold">Profile not found</p>
        <p className="mt-2 text-sm text-muted">
          @{username} doesn't exist or has set their profile to private.
        </p>
        <Link href="/members" className="btn-ghost mt-6 inline-flex">Browse members</Link>
      </div>
    );
  }

  const socials = Object.entries(profile.socials || {}).filter(([, v]) => v);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/members" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />Back to members
      </Link>

      {/* profile card */}
      <div className="card overflow-hidden">
        {/* cover */}
        <div
          className="h-32 bg-gradient-to-r from-accent2/40 to-accent/40"
          style={profile.coverURL ? { backgroundImage: `url(${profile.coverURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        />
        {/* avatar + actions */}
        <div className="-mt-10 flex items-end justify-between gap-4 px-5 pb-5">
          <div className="rounded-full ring-4 ring-surface w-fit">
            <Avatar profile={profile} size={80} showStatus />
          </div>
          {user && user.uid !== profile.uid && (
            <button
              className="btn-primary mb-1 gap-2"
              onClick={startDM}
              disabled={dmBusy}
            >
              <MessageSquare className="h-4 w-4" />Message
            </button>
          )}
        </div>

        <div className="space-y-3 px-5 pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold">{profile.fullName}</h1>
            <p className="text-sm text-muted">
              @{profile.username}
              {profile.privacy?.showInstitution !== false && profile.institution
                ? ` · ${profile.institution}`
                : ""}
            </p>
          </div>

          {profile.bio && <p className="text-sm">{profile.bio}</p>}

          {/* tags */}
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full bg-accent/15 px-2.5 py-1 text-xs text-accent">{profile.experience}</span>
            {[...(profile.interests || []), ...(profile.skills || [])].slice(0, 8).map((t) => (
              <span key={t} className="rounded-full bg-raised px-2.5 py-1 text-xs">{t}</span>
            ))}
          </div>

          {/* socials */}
          {socials.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {socials.map(([key, url]) => {
                const Icon = SOCIAL_ICONS[key] ?? Globe;
                return (
                  <a key={key} href={url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:border-accent hover:text-ink">
                    <Icon className="h-3.5 w-3.5" />{SOCIAL_LABELS[key]}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* showcase posts */}
      {showcasePosts.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-lg font-semibold">Projects</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {showcasePosts.map((post) => (
              <Link key={post.id} href={`/showcase/${post.id}`}
                className="card flex items-start gap-3 p-3 transition hover:border-accent">
                {post.imageURLs?.[0] ? (
                  <img src={post.imageURLs[0]} alt={post.title} className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-raised">
                    <Rocket className="h-6 w-6 text-muted" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-medium">{post.title}</p>
                  <p className="text-xs text-muted">{post.likeCount ?? 0} likes · {post.commentCount ?? 0} comments</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
