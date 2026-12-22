"use client";
import { useRef, useState } from "react";
import { Send, Loader2 } from "lucide-react";

/**
 * Chat text input with Send button and keyboard shortcuts.
 *
 * Props:
 *   onSend(text)  – async function; called with trimmed text
 *   placeholder   – string
 *   disabled      – bool
 *   maxLength     – number (default 2000)
 */
export default function ChatInput({ onSend, placeholder = "Write a message…", disabled = false, maxLength = 2000 }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const ref = useRef(null);

  async function submit() {
    const t = text.trim();
    if (!t || sending || disabled) return;
    setSending(true);
    try {
      await onSend(t);
      setText("");
      ref.current?.focus();
    } finally {
      setSending(false);
    }
  }

  function onKey(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="flex items-end gap-2 rounded-2xl border border-line bg-raised p-2">
      <textarea
        ref={ref}
        className="min-h-[40px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, maxLength))}
        onKeyDown={onKey}
        disabled={disabled || sending}
        rows={1}
        style={{ maxHeight: "140px" }}
        onInput={(e) => {
          e.target.style.height = "auto";
          e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px";
        }}
      />
      <button
        className="btn-primary shrink-0 p-2.5"
        onClick={submit}
        disabled={!text.trim() || sending || disabled}
        aria-label="Send"
      >
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      </button>
    </div>
  );
}
