// Three filter chips: All / Unread / Mentions. URL-driven via ?filter=
// Anti-bloat: no popover, no multi-select, no per-event-type filters.

"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { InboxFilter } from "@/lib/inbox";

const CHIPS: { value: InboxFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "mentions", label: "Mentions" },
];

export function FilterChips({
  active,
  unreadCount,
}: {
  active: InboxFilter;
  unreadCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function set(filter: InboxFilter) {
    const next = new URLSearchParams(params.toString());
    if (filter === "all") next.delete("filter"); // "all" is the default
    else next.set("filter", filter);
    const qs = next.toString();
    router.replace((qs ? `${pathname}?${qs}` : pathname) as never);
  }

  return (
    <nav role="tablist" aria-label="Inbox filter" className="flex items-center gap-1">
      {CHIPS.map((c) => {
        const isActive = c.value === active;
        return (
          <button
            key={c.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => set(c.value)}
            className={cn(
              "h-7 rounded px-2.5 text-xs transition-colors duration-120 ease-out-quart",
              isActive
                ? "bg-surface-2 font-medium text-text"
                : "text-text-muted hover:bg-surface-2/60 hover:text-text",
            )}
          >
            {c.label}
            {c.value === "unread" && unreadCount > 0 && (
              <span className="ml-1.5 inline-block min-w-4 rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-bg nums">
                {unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
