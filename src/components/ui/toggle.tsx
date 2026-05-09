// iOS-style switch. Track + thumb. Single accent on the "on" track.
// `role="switch"` for screen readers; click or Space/Enter toggles.

"use client";

import { cn } from "@/lib/utils";

export function Toggle({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={cn(
        "group relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-120 ease-out-quart",
        checked ? "bg-accent" : "bg-surface-2 border border-border",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-bg transition-[transform,box-shadow] duration-120 ease-out-quart",
          // Flat at rest; ambient lift only when interactive (hover/focus).
          "group-hover:shadow-ambient group-focus-visible:shadow-ambient",
          checked ? "translate-x-[18px]" : "translate-x-[2px]",
        )}
      />
    </button>
  );
}
