// Keyboard cheat sheet. Modal centered, three-column grid grouped by intent.
// No search, no internal nav. It's a quick-reference card. Esc closes.

"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { Kbd, KbdSequence } from "@/components/ui/kbd";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type Row = { label: string; keys: React.ReactNode };

const NAVIGATION: Row[] = [
  { label: "Inbox",     keys: <KbdSequence keys={["G", "I"]} /> },
  { label: "Board",     keys: <KbdSequence keys={["G", "B"]} /> },
  { label: "Sprints",   keys: <KbdSequence keys={["G", "S"]} /> },
  { label: "Reports",   keys: <KbdSequence keys={["G", "R"]} /> },
  { label: "Settings",  keys: <KbdSequence keys={["G", "T"]} /> },
  { label: "Search",    keys: <Kbd>/</Kbd> },
  { label: "Palette",   keys: <span className="inline-flex items-center gap-1"><Kbd>⌘</Kbd><Kbd>K</Kbd></span> },
  { label: "This sheet",keys: <Kbd>?</Kbd> },
];

const TASK_ACTIONS: Row[] = [
  { label: "Quick capture (anywhere)",  keys: <span className="inline-flex items-center gap-1"><Kbd>⌘</Kbd><Kbd>⇧</Kbd><Kbd>N</Kbd></span> },
  { label: "New task in active column", keys: <Kbd>N</Kbd> },
  { label: "Filter board",              keys: <Kbd>F</Kbd> },
  { label: "Move card focus down",      keys: <Kbd>J</Kbd> },
  { label: "Move card focus up",        keys: <Kbd>K</Kbd> },
  { label: "Switch column right",       keys: <Kbd>L</Kbd> },
  { label: "Switch column left",        keys: <Kbd>H</Kbd> },
  { label: "Open task",                 keys: <Kbd>↵</Kbd> },
  { label: "Close panel / modal",       keys: <Kbd>Esc</Kbd> },
];

const EDITING: Row[] = [
  { label: "Edit title",   keys: <Kbd>E</Kbd> },
  { label: "Comment",      keys: <Kbd>C</Kbd> },
  { label: "Post comment", keys: <span className="inline-flex items-center gap-1"><Kbd>⌘</Kbd><Kbd>↵</Kbd></span> },
];

export function ShortcutOverlay({ open, onOpenChange }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Keyboard shortcuts"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
    >
      <button
        type="button"
        aria-label="Close shortcuts"
        tabIndex={-1}
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-bg/55 animate-fade-in"
      />

      <section
        className={cn(
          "relative z-10 w-full max-w-3xl overflow-hidden rounded-lg border border-border bg-surface shadow-ambient-lg",
          "animate-fade-in",
        )}
      >
        <header className="flex items-center justify-between border-b border-border-soft px-5 py-3">
          <h2 className="text-sm font-semibold text-text">Keyboard shortcuts</h2>
          <IconButton label="Close" onClick={() => onOpenChange(false)}>
            <X size={14} />
          </IconButton>
        </header>

        <div className="grid grid-cols-1 gap-x-8 gap-y-6 p-6 sm:grid-cols-3">
          <Group title="Navigation" rows={NAVIGATION} />
          <Group title="Task actions" rows={TASK_ACTIONS} />
          <Group title="Editing" rows={EDITING} />
        </div>

        <footer className="border-t border-border-soft px-5 py-2.5 text-2xs text-text-faint">
          Press <Kbd className="mx-0.5">Esc</Kbd> to close
        </footer>
      </section>
    </div>
  );
}

function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div>
      <h3 className="mb-2.5 text-2xs font-medium text-text-faint">{title}</h3>
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li
            key={r.label}
            className="flex items-center justify-between gap-3 text-xs text-text"
          >
            <span>{r.label}</span>
            {r.keys}
          </li>
        ))}
      </ul>
    </div>
  );
}
