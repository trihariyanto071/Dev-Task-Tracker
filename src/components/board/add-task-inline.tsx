// Inline +Add task at column bottom. Title-only on Enter, Esc cancels.
// Single field — minimum-friction path per "Speed feels right".

"use client";

import { useState, useRef, useEffect } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskStatus } from "@/lib/types";

export function AddTaskInline({
  status,
  onCreate,
}: {
  status: TaskStatus;
  onCreate: (title: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [pending, setPending] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);

  // Listen for the 'n' shortcut, which dispatches a column-targeted event.
  useEffect(() => {
    const onOpenAddTask = (e: Event) => {
      const detail = (e as CustomEvent<{ status: TaskStatus }>).detail;
      if (detail?.status === status) setOpen(true);
    };
    window.addEventListener("devtrack:open-add-task", onOpenAddTask);
    return () =>
      window.removeEventListener("devtrack:open-add-task", onOpenAddTask);
  }, [status]);

  async function submit() {
    const t = title.trim();
    if (!t || pending) return;
    setPending(true);
    try {
      await onCreate(t);
      setTitle("");
      // Stay open: dev habit is to add several in a row.
      ref.current?.focus();
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Add task in this column (N)"
        className={cn(
          "mt-1.5 flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-xs",
          "text-text-faint hover:bg-surface-2 hover:text-text-muted",
          "transition-colors duration-120 ease-out-quart",
        )}
      >
        <Plus size={13} />
        <span>Add task</span>
      </button>
    );
  }

  return (
    <div className="mt-1.5 rounded-md border border-accent-ring bg-surface p-2">
      <textarea
        ref={ref}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void submit();
          } else if (e.key === "Escape") {
            setOpen(false);
            setTitle("");
          }
        }}
        rows={2}
        placeholder="What needs to be done?"
        data-gramm="false"
        data-1p-ignore="true"
        suppressHydrationWarning
        className={cn(
          "w-full resize-none border-0 bg-transparent text-sm font-medium leading-snug text-text",
          "placeholder:text-text-faint focus:outline-none",
        )}
      />
      <div className="mt-1 flex items-center justify-between text-2xs text-text-faint">
        <span>
          <kbd className="font-medium nums">Enter</kbd> to save ·{" "}
          <kbd className="font-medium nums">Esc</kbd> to cancel
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-text-muted hover:text-text"
        >
          Close
        </button>
      </div>
    </div>
  );
}
