import { useState } from "react";
import { EyeOff } from "lucide-react";

/** Hides sensitive note text until the user explicitly reveals it. */
export default function SensitiveText({ text, className = "" }: { text: string; className?: string }) {
  const [revealed, setRevealed] = useState(false);
  if (revealed) {
    return (
      <span className={className}>
        {text}{" "}
        <button className="ml-1 align-baseline text-xs font-semibold text-primary hover:underline" onClick={() => setRevealed(false)} type="button">Hide</button>
      </span>
    );
  }
  return (
    <button
      aria-label="Sensitive note hidden. Tap to reveal."
      className="inline-flex items-center gap-1.5 rounded-md bg-border/60 px-2 py-1 text-xs font-semibold text-muted hover:text-text"
      onClick={() => setRevealed(true)}
      type="button"
    >
      <EyeOff aria-hidden="true" size={13} />Sensitive · tap to reveal
    </button>
  );
}
