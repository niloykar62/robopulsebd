"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  getConversation, subscribeMessages,
  sendMessage, editMessage, deleteMessage, markRead,
} from "@/lib/messages";
import ChatMessage from "@/components/ChatMessage";
import ChatInput from "@/components/ChatInput";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

export default function ConversationPage() {
  const { convId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState(null);
  const bottomRef = useRef(null);

  // load conversation metadata once
  useEffect(() => {
    if (!convId) return;
    getConversation(convId).then((c) => {
      if (!c || !c.participantIds.includes(user?.uid)) {
        router.replace("/messages");
        return;
      }
      setConv(c);
    });
  }, [convId, user?.uid, router]);

  // subscribe to messages
  useEffect(() => {
    if (!convId) return;
    return subscribeMessages(convId, setMessages);
  }, [convId]);

  // mark as read when opening
  useEffect(() => {
    if (!convId || !user) return;
    markRead(convId, user.uid);
  }, [convId, user?.uid]);

  // scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length]);

  if (!conv || messages === null) return <Spinner full label="Loading conversation…" />;

  const otherUid = conv.participantIds.find((id) => id !== user.uid);
  const other = conv.participants?.[otherUid] || {};
  const unverified = user && !user.emailVerified && user.providerData?.some((p) => p.providerId === "password");

  async function handleSend(text) {
    try {
      await sendMessage(convId, user.uid, profile, text, otherUid);
    } catch (e) {
      toast.error(friendlyError(e));
      throw e;
    }
  }

  async function handleEdit(msgId, newText) {
    try { await editMessage(convId, msgId, user.uid, newText); }
    catch (e) { toast.error(friendlyError(e)); throw e; }
  }

  async function handleDelete(msgId) {
    try { await deleteMessage(convId, msgId, user.uid); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  // Map DM messages to the shape ChatMessage expects
  function toMsgShape(m) {
    return {
      ...m,
      authorUid: m.senderUid,
      authorName: m.senderName,
      authorUsername: m.senderUsername,
      authorPhotoURL: m.senderPhotoURL,
    };
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem-6rem)] max-w-2xl flex-col md:h-[calc(100dvh-0px)]">
      {/* header */}
      <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 shrink-0">
        <Link href="/messages" className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-ink">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar profile={other} size={36} />
        <div className="min-w-0">
          <p className="font-display font-semibold">{other.displayName}</p>
          <p className="text-xs text-muted">@{other.username}</p>
        </div>
      </div>

      {/* message list */}
      <div className="flex-1 overflow-y-auto space-y-4 p-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <Avatar profile={other} size={56} />
            <p className="font-display text-lg font-semibold">{other.displayName}</p>
            <p className="text-sm text-muted">This is the beginning of your conversation with @{other.username}.</p>
          </div>
        ) : (
          messages.map((m) => (
            <ChatMessage
              key={m.id}
              msg={toMsgShape(m)}
              isMine={m.senderUid === user.uid}
              onEdit={m.senderUid === user.uid && !m.deleted ? (t) => handleEdit(m.id, t) : undefined}
              onDelete={m.senderUid === user.uid && !m.deleted ? () => handleDelete(m.id) : undefined}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* input */}
      <div className="shrink-0 border-t border-line p-3">
        {unverified ? (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-300">
            Verify your email to send messages.
          </p>
        ) : (
          <ChatInput onSend={handleSend} placeholder={`Message ${other.displayName}…`} />
        )}
      </div>
    </div>
  );
}
