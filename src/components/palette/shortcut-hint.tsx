// Small "Press ? for shortcuts" affordance, fixed bottom-right.
//
// Why it exists: the ?-cheatsheet itself was discoverable only by accident —
// users who didn't read PRODUCT.md never learned the keyboard layer. This is
// the smallest possible nudge: one quiet pill, dismissible, persists via
// localStorage. Auto-dismisses after the user opens the cheatsheet once
// (they discovered it; no need to keep nagging).
//
// Hides while any keyboard surface (palette, sheet, capture) is open, and
// while a g-sequence chip is showing (same corner — don't stack).

"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";

const STORAGE_KEY = "devtrack:shortcut-hint-dismissed";

type Props = {
  /** Open the cheatsheet when the pill body is clicked. */
  onOpenSheet: () => void;
  /** Hide while any modal surface is open. */
  surfaceOpen: boolean;
  /** Hide when the g-sequence chip is showing (same corner). */
  sequencePending: boolean;
  /** When the user opens the sheet (via any path), dismiss the hint forever. */
  sheetEverOpened: boolean;
};

export function ShortcutHint({
  onOpenSheet,
  surfaceOpen,
  sequencePending,
  sheetEverOpened,
}: Props) {
  // Mounted-only flag so we don't flash the pill before checking localStorage.
  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      setDismissed(stored === "1");
    } catch {
      // localStorage blocked — show by default; user can dismiss in-session.
      setDismissed(false);
    }
    setMounted(true);
  }, []);

  // Auto-dismiss the first time the sheet is opened — discovery is the goal.
  useEffect(() => {
    if (sheetEverOpened && !dismissed) {
      try {
        window.localStorage.setItem(STORAGE_KEY, "1");
      } catch {
        /* ignore */
      }
      setDismissed(true);
    }
  }, [sheetEverOpened, dismissed]);

  function dismiss() {
    try {
      window.localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
  }

  if (!mounted) return null;
  if (dismissed) return null;
  if (surfaceOpen) return null;
  if (sequencePending) return null;

  return (
    <div
      className="pointer-events-auto fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-md border border-border-soft bg-surface/95 px-2 py-1 text-2xs text-text-muted shadow-ambient animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <button
        type="button"
        onClick={onOpenSheet}
        className="inline-flex items-center gap-1.5 rounded text-text-muted hover:text-text transition-colors duration-120 ease-out-quart"
      >
        <span>Press</span>
        <Kbd>?</Kbd>
        <span>for shortcuts</span>
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={dismiss}
        className="-mr-0.5 inline-flex h-4 w-4 items-center justify-center rounded text-text-faint hover:bg-surface-2 hover:text-text"
      >
        <X size={10} />
      </button>
    </div>
  );
}
