// One row in the Inbox. Lean: avatar + sentence + relative time.
// Unread: leading dot + weight 500 + text-text. Read: weight 400 + text-text-muted.
// Click → navigate to /board?task=<TASK_CODE>.

"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { cn, relativeTime } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { inboxCopy } from "@/lib/inbox";
import type { InboxItem } from "@/lib/inbox";

export function InboxItemRow({
  item,
  onView,
}: {
  item: InboxItem;
  onView: (id: string) => void;
}) {
  const copy = inboxCopy(item);
  const ref = useRef<HTMLAnchorElement | null>(null);
  const unread = item.readAt === null;

  // Auto-mark-as-read after the row has been visible for ≥1500ms.
  useEffect(() => {
    if (!unread || !ref.current) return;
    const el = ref.current;
    let timer: number | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting && e.intersectionRatio >= 0.5) {
            if (timer === null) {
              timer = window.setTimeout(() => {
                onView(item.id);
                timer = null;
              }, 1500);
            }
          } else if (timer !== null) {
            window.clearTimeout(timer);
            timer = null;
          }
        }
      },
      { threshold: [0, 0.5, 1] },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [item.id, unread, onView]);

  // Task code is "DTR-42" → project key is "DTR". Route through project-scoped board.
  const projectKey = copy.taskCode.split("-")[0];
  const taskHref = `/p/${projectKey}/board?task=${copy.taskCode}` as const;

  return (
    <Link
      ref={ref}
      href={taskHref}
      className={cn(
        "group flex items-center gap-3 rounded px-2 py-2 transition-colors duration-120 ease-out-quart",
        "hover:bg-surface-2/50",
        // Subtle horizontal slot for the unread dot — preserves alignment when read.
        "pl-2",
      )}
    >
      {/* Unread dot, fixed slot at the very left */}
      <span
        aria-hidden
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full transition-opacity duration-120 ease-out-quart",
          unread ? "bg-accent" : "bg-transparent",
        )}
      />

      {item.event.actor ? (
        <Avatar
          size="sm"
          initials={item.event.actor.initials}
          hue={item.event.actor.hue}
        />
      ) : (
        <span className="h-6 w-6 shrink-0 rounded-full bg-surface-2" />
      )}

      <p
        className={cn(
          "flex-1 truncate text-sm",
          unread ? "font-medium text-text" : "font-normal text-text-muted",
        )}
      >
        <span>{copy.actor}</span>
        <span>{copy.before}</span>
        <span
          className={cn(
            "font-mono text-2xs nums",
            unread ? "text-accent" : "text-text-muted",
          )}
        >
          {copy.taskCode}
        </span>
        {copy.after && <span>{copy.after}</span>}
      </p>

      {/* Relative time + tooltip both derive from the user's clock and locale,
          so server SSR and client hydration produce slightly different strings
          (e.g. "5m ago" → "6m ago" if the minute rolls over, or "Apr 24" vs
          "24 Apr" depending on locale). suppressHydrationWarning is the React-
          recommended escape hatch for this exact case. */}
      <span
        className={cn(
          "shrink-0 text-2xs nums",
          unread ? "text-text-muted" : "text-text-faint",
        )}
        title={new Date(item.createdAt).toLocaleString("en-US")}
        suppressHydrationWarning
      >
        {relativeTime(item.createdAt)}
      </span>
    </Link>
  );
}
