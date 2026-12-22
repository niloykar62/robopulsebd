import { Loader2 } from "lucide-react";
export default function Spinner({ full, label = "Loading" }) {
  return (
    <div className={`flex items-center justify-center ${full ? "min-h-dvh" : "py-16"}`} role="status">
      <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}
