// Keyboard chip. Tabular numerals, mono font, tight padding.
// Used in shortcut overlay, palette footer, topbar hint.

import { cn } from "@/lib/utils";

export function Kbd({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded border border-border-soft bg-surface-2/70 px-1.5 font-mono text-[10px] font-medium text-text-muted nums leading-none",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

// Sequence: "G B" rendered as two pills with a gap. Distinct from "Cmd+B" (one chord).
export function KbdSequence({ keys }: { keys: string[] }) {
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((k, i) => (
        <Kbd key={i}>{k}</Kbd>
      ))}
    </span>
  );
}
