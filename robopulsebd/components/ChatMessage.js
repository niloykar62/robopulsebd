"use client";
import { useState } from "react";
import { MoreVertical, Pencil, Trash2, Check, X, MessageSquare } from "lucide-react";
import Avatar from "./Avatar";

/** Format a Firestore Timestamp or JS Date relative to now. */
export function relativeTime(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return Math.floor(diff / 60) + "m ago";
  if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Format a Firestore Timestamp as a short time string. */
export function shortTime(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

const REACTIONS = ["👍", "❤️", "😄", "🚀", "👀"];

/**
 * A single chat message bubble.
 *
 * Props:
 *   msg          – { text, authorUid|senderUid, authorName|senderName,
 *                    authorUsername|senderUsername, authorPhotoURL|senderPhotoURL,
 *                    createdAt, edited, replyCount, reactions }
 *   isMine       – bool
 *   onEdit       – (newText) => void  (omit to hide edit)
 *   onDelete     – () => void         (omit to hide delete)
 *   onReply      – () => void         (omit to hide thread button)
 *   onReact      – (emoji) => void    (omit to hide reactions)
 *   showThread   – bool, renders reply count badge
 */
export default function ChatMessage({
  msg,
  isMine,
  onEdit,
  onDelete,
  onReply,
  onReact,
  showThread = false,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.text);
  const [reactOpen, setReactOpen] = useState(false);

  const name = msg.authorName ?? msg.senderName ?? "";
  const username = msg.authorUsername ?? msg.senderUsername ?? "";
  const photo = msg.authorPhotoURL ?? msg.senderPhotoURL ?? "";

  async function submitEdit() {
    if (draft.trim() === msg.text) { setEditing(false); return; }
    await onEdit(draft.trim());
    setEditing(false);
  }

  const profile = { fullName: name, username, photoURL: photo };

  return (
    <div className={`group flex gap-3 ${isMine ? "flex-row-reverse" : ""}`}>
      <div className="mt-1 shrink-0">
        <Avatar profile={profile} size={36} />
      </div>

      <div className={`flex max-w-[75%] flex-col gap-1 ${isMine ? "items-end" : "items-start"}`}>
        {/* name + time */}
        <div className={`flex items-center gap-2 text-xs text-muted ${isMine ? "flex-row-reverse" : ""}`}>
          <span className="font-medium text-ink">{name}</span>
          <span>{shortTime(msg.createdAt)}</span>
          {msg.edited && <span className="italic">(edited)</span>}
        </div>

        {/* bubble */}
        <div className="relative">
          {editing ? (
            <div className="flex flex-col gap-2">
              <textarea
                className="input min-w-[240px] resize-none text-sm"
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitEdit(); } if (e.key === "Escape") setEditing(false); }}
                autoFocus
              />
              <div className="flex gap-2">
                <button className="btn-primary py-1 text-xs" onClick={submitEdit}><Check className="h-3.5 w-3.5" />Save</button>
                <button className="btn-ghost py-1 text-xs" onClick={() => { setEditing(false); setDraft(msg.text); }}><X className="h-3.5 w-3.5" />Cancel</button>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-2xl px-3.5 py-2.5 text-sm ${
                isMine
                  ? "rounded-tr-sm bg-gradient-to-br from-accent2/70 to-accent/70 text-ink"
                  : "rounded-tl-sm bg-raised text-ink"
              } ${msg.deleted ? "italic text-muted" : ""}`}
            >
              {msg.text}
            </div>
          )}

          {/* action row (hover) */}
          {!editing && !msg.deleted && (
            <div className={`absolute top-0 flex items-center gap-1 opacity-0 transition group-hover:opacity-100 ${isMine ? "right-full mr-2" : "left-full ml-2"}`}>
              {onReact && (
                <div className="relative">
                  <button
                    className="rounded-lg p-1 hover:bg-raised"
                    onClick={() => setReactOpen((v) => !v)}
                    aria-label="React"
                  >
                    😊
                  </button>
                  {reactOpen && (
                    <div className="absolute bottom-full z-10 mb-1 flex gap-1 rounded-xl border border-line bg-surface p-1.5 shadow-lg">
                      {REACTIONS.map((e) => (
                        <button
                          key={e}
                          className="rounded-lg p-1 text-base hover:bg-raised"
                          onClick={() => { onReact(e); setReactOpen(false); }}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {onReply && (
                <button className="rounded-lg p-1 hover:bg-raised" onClick={onReply} aria-label="Reply in thread">
                  <MessageSquare className="h-4 w-4 text-muted" />
                </button>
              )}
              {(onEdit || onDelete) && (
                <div className="relative">
                  <button
                    className="rounded-lg p-1 hover:bg-raised"
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="More options"
                  >
                    <MoreVertical className="h-4 w-4 text-muted" />
                  </button>
                  {menuOpen && (
                    <div className="absolute bottom-full z-10 mb-1 w-32 overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
                      {onEdit && (
                        <button
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-raised"
                          onClick={() => { setEditing(true); setMenuOpen(false); }}
                        >
                          <Pencil className="h-3.5 w-3.5" />Edit
                        </button>
                      )}
                      {onDelete && (
                        <button
                          className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-raised"
                          onClick={() => { onDelete(); setMenuOpen(false); }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* reactions display */}
        {msg.reactions && Object.keys(msg.reactions).length > 0 && (
          <div className="flex flex-wrap gap-1">
            {Object.entries(msg.reactions).map(([emoji, uids]) =>
              uids.length > 0 ? (
                <button
                  key={emoji}
                  onClick={() => onReact?.(emoji)}
                  className="flex items-center gap-1 rounded-full border border-line bg-raised px-2 py-0.5 text-xs hover:border-accent"
                >
                  {emoji} {uids.length}
                </button>
              ) : null
            )}
          </div>
        )}

        {/* thread badge */}
        {showThread && msg.replyCount > 0 && (
          <button
            onClick={onReply}
            className="flex items-center gap-1 text-xs text-accent hover:underline"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            {msg.replyCount} repl{msg.replyCount === 1 ? "y" : "ies"}
          </button>
        )}
      </div>
    </div>
  );
}
