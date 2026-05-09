// Inbox client. Owns: polling, optimistic read state, "N new" badge,
// IntersectionObserver auto-read batching.

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { FilterChips } from "./filter-chips";
import { InboxItemRow } from "./inbox-item";
import { dayBucket } from "@/lib/inbox";
import type { InboxItem, InboxFilter } from "@/lib/inbox";

const POLL_MS = 30_000;

type Props = {
  initialItems: InboxItem[];
  initialUnreadCount: number;
  filter: InboxFilter;
  recipientId: string;
};

export function InboxClient({
  initialItems,
  initialUnreadCount,
  filter,
  recipientId,
}: Props) {
  const [items, setItems] = useState<InboxItem[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [pendingNew, setPendingNew] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Batched auto-read: collect IDs and POST every 500ms.
  const readQueue = useRef<Set<string>>(new Set());
  const flushTimer = useRef<number | null>(null);

  const flushReads = useCallback(async () => {
    flushTimer.current = null;
    const ids = Array.from(readQueue.current);
    if (ids.length === 0) return;
    readQueue.current.clear();

    // Optimistic UI: mark immediately.
    const now = new Date();
    setItems((prev) =>
      prev.map((it) => (ids.includes(it.id) && !it.readAt ? { ...it, readAt: now } : it)),
    );
    setUnreadCount((c) => Math.max(0, c - ids.length));

    try {
      await fetch("/api/inbox/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, recipientId }),
      });
    } catch {
      /* keep optimistic state; revert on next polling cycle if needed */
    }
  }, [recipientId]);

  const queueRead = useCallback(
    (id: string) => {
      readQueue.current.add(id);
      if (flushTimer.current === null) {
        flushTimer.current = window.setTimeout(flushReads, 500);
      }
    },
    [flushReads],
  );

  // Polling: fetch newer items, surface as a "N new" badge.
  useEffect(() => {
    const tick = async () => {
      const latest = items[0]?.id;
      if (!latest) return; // nothing yet, skip
      try {
        const url = new URL("/api/inbox", window.location.origin);
        url.searchParams.set("recipient", recipientId);
        url.searchParams.set("filter", filter);
        url.searchParams.set("since", latest);
        const res = await fetch(url.toString());
        if (!res.ok) return;
        const data = (await res.json()) as { items: InboxItem[]; unreadCount: number };
        if (data.items.length > 0) {
          setPendingNew((prev) => [...data.items, ...prev]);
          setUnreadCount(data.unreadCount);
        }
      } catch {
        /* network blips are silent — next tick will retry */
      }
    };

    const id = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(id);
  }, [items, filter, recipientId]);

  const mergeNew = useCallback(() => {
    if (pendingNew.length === 0) return;
    setItems((prev) => [...pendingNew, ...prev]);
    setPendingNew([]);
    // Smooth-scroll the list region to top.
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [pendingNew]);

  const markAllAsRead = useCallback(async () => {
    const now = new Date();
    setItems((prev) => prev.map((it) => (it.readAt ? it : { ...it, readAt: now })));
    setUnreadCount(0);
    try {
      await fetch("/api/inbox/read-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId }),
      });
    } catch {
      /* optimistic; next polling cycle reconciles */
    }
  }, [recipientId]);

  // Group by day bucket while preserving order.
  const groups = useMemo(() => {
    const order: Array<"Today" | "Yesterday" | "This week" | "Earlier"> = [
      "Today",
      "Yesterday",
      "This week",
      "Earlier",
    ];
    const buckets = new Map<string, InboxItem[]>();
    for (const it of items) {
      const k = dayBucket(new Date(it.createdAt));
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k)!.push(it);
    }
    return order
      .filter((k) => (buckets.get(k)?.length ?? 0) > 0)
      .map((k) => ({ label: k, items: buckets.get(k)! }));
  }, [items]);

  return (
    <div className="mx-auto w-full max-w-[720px] px-6 py-8">
      {/* Header */}
      <header className="mb-6 flex items-end justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-text">Inbox</h1>
        <div className="flex items-center gap-2">
          <FilterChips active={filter} unreadCount={unreadCount} />
          <button
            type="button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded border border-border bg-surface px-2 text-xs transition-colors duration-120 ease-out-quart",
              unreadCount === 0
                ? "cursor-default text-text-faint"
                : "text-text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <Check size={13} />
            <span>Mark all as read</span>
          </button>
        </div>
      </header>

      {/* "N new" badge — appears when polling finds new items */}
      {pendingNew.length > 0 && (
        <div className="mb-3 flex justify-center">
          <button
            type="button"
            onClick={mergeNew}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent-ring bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition-colors duration-120 ease-out-quart hover:brightness-110 animate-fade-in"
          >
            <RefreshCw size={12} />
            <span>{pendingNew.length} new</span>
          </button>
        </div>
      )}

      {/* List */}
      {items.length === 0 ? (
        <Empty filter={filter} />
      ) : (
        <ul className="space-y-6">
          {groups.map((g) => (
            <li key={g.label}>
              <h2 className="sticky top-0 z-10 -mx-2 mb-1.5 bg-bg/95 px-2 pb-1 pt-1 text-2xs font-medium text-text-faint">
                {g.label}
              </h2>
              <ul className="space-y-0.5">
                {g.items.map((it) => (
                  <li key={it.id}>
                    <InboxItemRow item={it} onView={queueRead} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Empty({ filter }: { filter: InboxFilter }) {
  if (filter === "unread") {
    return (
      <div className="mt-16 text-center">
        <p className="text-sm text-text-faint" style={{ maxWidth: "44ch", margin: "0 auto" }}>
          All caught up. New mentions and assignments will appear here.
        </p>
      </div>
    );
  }
  if (filter === "mentions") {
    return (
      <div className="mt-16 text-center">
        <p className="text-sm text-text-faint">
          No mentions yet.
        </p>
      </div>
    );
  }
  return (
    <div className="mt-16 text-center">
      <p className="text-sm text-text-faint">
        Nothing here yet.
      </p>
    </div>
  );
}
