"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Hash, X, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  getChannel, subscribePosts, sendPost, editPost, deletePost,
  toggleReaction, sendReply, subscribeReplies, deleteReply,
} from "@/lib/community";
import ChatMessage from "@/components/ChatMessage";
import ChatInput from "@/components/ChatInput";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

// ── thread panel (replies to a single post) ───────────────────────────────────
function ThreadPanel({ channelId, post, user, profile, onClose }) {
  const toast = useToast();
  const [replies, setReplies] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => subscribeReplies(channelId, post.id, setReplies), [channelId, post.id]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [replies]);

  async function handleSend(text) {
    try { await sendReply(channelId, post.id, user, profile, text); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  return (
    <div className="flex h-full flex-col border-l border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="font-display font-semibold">Thread</p>
          <p className="text-xs text-muted">{post.replyCount ?? 0} repl{post.replyCount !== 1 ? "ies" : "y"}</p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close thread"><X className="h-5 w-5" /></button>
      </div>

      {/* parent post */}
      <div className="border-b border-line/50 p-4">
        <ChatMessage
          msg={post}
          isMine={post.authorUid === user.uid}
        />
      </div>

      {/* replies */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {replies === null ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : replies.length === 0 ? (
          <p className="text-center text-sm text-muted py-8">No replies yet. Start the thread.</p>
        ) : (
          replies.map((r) => (
            <ChatMessage
              key={r.id}
              msg={r}
              isMine={r.authorUid === user.uid}
              onDelete={r.authorUid === user.uid ? async () => {
                try { await deleteReply(channelId, post.id, r.id, user.uid); }
                catch (e) { toast.error(friendlyError(e)); }
              } : undefined}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-line p-3">
        <ChatInput onSend={handleSend} placeholder="Reply in thread…" />
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function ChannelPage() {
  const { channelId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [channel, setChannel] = useState(null);
  const [posts, setPosts] = useState(null);
  const [threadPost, setThreadPost] = useState(null); // post whose thread is open
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!channelId) return;
    getChannel(channelId).then((ch) => { if (!ch) router.replace("/community"); else setChannel(ch); });
  }, [channelId, router]);

  useEffect(() => {
    if (!channelId) return;
    return subscribePosts(channelId, setPosts);
  }, [channelId]);

  // scroll to bottom when new posts arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [posts?.length]);

  if (!channel || posts === null) return <Spinner full label="Loading channel…" />;

  const unverified = user && !user.emailVerified && user.providerData?.some((p) => p.providerId === "password");

  async function handleSend(text) {
    try { await sendPost(channelId, user, profile, text); }
    catch (e) { toast.error(friendlyError(e)); throw e; }
  }

  async function handleEdit(postId, newText) {
    try { await editPost(channelId, postId, user.uid, newText); }
    catch (e) { toast.error(friendlyError(e)); throw e; }
  }

  async function handleDelete(postId) {
    if (!confirm("Delete this message?")) return;
    try { await deletePost(channelId, postId, user.uid); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  async function handleReact(postId, emoji) {
    try { await toggleReaction(channelId, postId, user.uid, emoji); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem-6rem)] max-w-6xl flex-col md:h-[calc(100dvh-0px)]">
      {/* channel header */}
      <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 shrink-0">
        <Link href="/community" className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-ink md:hidden">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-raised">
          <Hash className="h-5 w-5 text-accent" />
        </div>
        <div className="min-w-0">
          <p className="font-display font-semibold">#{channel.name}</p>
          {channel.description && <p className="truncate text-xs text-muted">{channel.description}</p>}
        </div>
        {threadPost && (
          <button
            className="ml-auto flex items-center gap-1 text-xs text-muted hover:text-ink"
            onClick={() => setThreadPost(null)}
          >
            Close thread <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* main chat column */}
        <div className={`flex flex-1 flex-col overflow-hidden ${threadPost ? "hidden md:flex" : ""}`}>
          <div className="flex-1 overflow-y-auto space-y-4 p-4">
            {posts.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <Hash className="h-10 w-10 text-muted" />
                <p className="font-display text-lg font-semibold">#{channel.name}</p>
                <p className="text-sm text-muted">This is the start of #{channel.name}. Be the first to say something.</p>
              </div>
            ) : (
              posts.map((p) => (
                <ChatMessage
                  key={p.id}
                  msg={p}
                  isMine={p.authorUid === user.uid}
                  onEdit={p.authorUid === user.uid ? (t) => handleEdit(p.id, t) : undefined}
                  onDelete={p.authorUid === user.uid ? () => handleDelete(p.id) : undefined}
                  onReply={() => setThreadPost(p)}
                  onReact={(emoji) => handleReact(p.id, emoji)}
                  showThread
                />
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 border-t border-line p-3">
            {unverified ? (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-300">
                Verify your email to post in channels.
              </p>
            ) : (
              <ChatInput onSend={handleSend} placeholder={`Message #${channel.name}…`} />
            )}
          </div>
        </div>

        {/* thread panel */}
        {threadPost && (
          <div className="w-full overflow-hidden md:w-96 md:shrink-0">
            <ThreadPanel
              channelId={channelId}
              post={threadPost}
              user={user}
              profile={profile}
              onClose={() => setThreadPost(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
