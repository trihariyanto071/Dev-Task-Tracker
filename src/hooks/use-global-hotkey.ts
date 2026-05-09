// Global single-key hotkey hook. Suspended in inputs/textareas/contenteditable
// unless `allowInInput: true`. Tracks `enabled` so callers can disable from outside
// (used to suspend hotkeys when palette/sheet/modal is open).

"use client";

import { useEffect, useState } from "react";

type Mod = "ctrl" | "meta" | "shift" | "alt" | "cmd";

export type HotkeyOptions = {
  enabled?: boolean;
  allowInInput?: boolean;
  preventDefault?: boolean;
  // Modifier requirement. "cmd" = meta on mac, ctrl on others; matched via either.
  mod?: Mod;
};

export function isInputElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  return false;
}

function modifierMatches(e: KeyboardEvent, mod?: Mod): boolean {
  if (!mod) {
    // Bare key: must NOT have any modifier (except shift for capitalization).
    return !e.ctrlKey && !e.metaKey && !e.altKey;
  }
  switch (mod) {
    case "ctrl": return e.ctrlKey && !e.metaKey;
    case "meta": return e.metaKey;
    case "cmd":  return e.ctrlKey || e.metaKey; // platform-flexible
    case "shift": return e.shiftKey;
    case "alt":  return e.altKey;
  }
}

/**
 * Bind a single keystroke (or chord) globally. Auto-cleans up on unmount.
 *
 * @example
 * useGlobalHotkey("n", () => openAddTask(), { enabled: !modalOpen });
 * useGlobalHotkey("k", openPalette, { mod: "cmd", allowInInput: true });
 */
export function useGlobalHotkey(
  key: string,
  handler: (e: KeyboardEvent) => void,
  options: HotkeyOptions = {},
) {
  const { enabled = true, allowInInput = false, preventDefault = true, mod } = options;

  useEffect(() => {
    if (!enabled) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key.toLowerCase()) return;
      if (!modifierMatches(e, mod)) return;
      if (!allowInInput && isInputElement(e.target)) return;

      if (preventDefault) e.preventDefault();
      handler(e);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, handler, enabled, allowInInput, preventDefault, mod]);
}

/**
 * Two-key sequence hotkey, vim-style. Hold first key for ≤500ms, then press second.
 * Renders nothing visually; the consumer can read `pendingPrefix` from the
 * accompanying `useKeySequenceState` hook to show a chip.
 */
export function useKeySequence(
  prefix: string,
  next: string,
  handler: () => void,
  options: { enabled?: boolean; timeout?: number } = {},
) {
  const { enabled = true, timeout = 500 } = options;

  useEffect(() => {
    if (!enabled) return;

    let armed = false;
    let armedTimer: number | null = null;

    const disarm = () => {
      armed = false;
      if (armedTimer !== null) {
        window.clearTimeout(armedTimer);
        armedTimer = null;
      }
    };

    const onKey = (e: KeyboardEvent) => {
      // Inputs disable sequences entirely.
      if (isInputElement(e.target)) return;
      // Modifiers disqualify (we want bare-key sequences only).
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();

      if (!armed) {
        if (k === prefix.toLowerCase()) {
          armed = true;
          armedTimer = window.setTimeout(disarm, timeout);
        }
        return;
      }

      // Already armed.
      if (k === next.toLowerCase()) {
        e.preventDefault();
        disarm();
        handler();
      } else {
        // Wrong second key — disarm but let the key flow.
        disarm();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      disarm();
    };
  }, [prefix, next, handler, enabled, timeout]);
}

/**
 * Listen for the "armed" state of any prefix (so a chip can render).
 * Implements its own `g` listener to be lightweight and decoupled from sequence handlers.
 */
export function usePendingPrefix(
  prefix: string,
  options: { enabled?: boolean; timeout?: number } = {},
): boolean {
  const { enabled = true, timeout = 500 } = options;

  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let timer: number | null = null;

    const onKey = (e: KeyboardEvent) => {
      if (isInputElement(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === prefix.toLowerCase()) {
        setPending(true);
        if (timer !== null) window.clearTimeout(timer);
        timer = window.setTimeout(() => setPending(false), timeout);
      } else if (pending) {
        setPending(false);
        if (timer !== null) window.clearTimeout(timer);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [prefix, enabled, timeout, pending]);

  return pending;
}
