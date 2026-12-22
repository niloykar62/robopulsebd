"use client";
import { useState } from "react";
import { X } from "lucide-react";

export default function TagInput({ id, value, onChange, placeholder, max = 12 }) {
  const [text, setText] = useState("");
  function add() {
    const t = text.trim();
    if (t && !value.some((v) => v.toLowerCase() === t.toLowerCase()) && value.length < max) onChange([...value, t.slice(0, 30)]);
    setText("");
  }
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-accent/15 py-1 pl-2.5 pr-1.5 text-xs text-accent">
            {t}<button type="button" onClick={() => onChange(value.filter((v) => v !== t))} aria-label={`Remove ${t}`}><X className="h-3 w-3" /></button>
          </span>
        ))}
      </div>
      <input id={id} className="input mt-2" value={text} placeholder={value.length >= max ? `Limit of ${max} reached` : placeholder} disabled={value.length >= max}
        onChange={(e) => setText(e.target.value)} onBlur={add}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }} />
      <p className="hint">Press Enter to add. Up to {max}.</p>
    </div>
  );
}
