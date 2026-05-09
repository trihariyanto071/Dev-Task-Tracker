// User menu in topbar. Avatar (image OR monogram) opens a small popover with
// session info + Sign out. Outside-click + Esc close. Uses Server Action via
// inline form for sign-out so we don't pull `next-auth/react` into the bundle.

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LogOut, Settings as SettingsIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { signOutAction } from "@/lib/auth-actions";

export function UserMenu({
  user,
}: {
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    initials: string;
    hue: number;
  };
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    // Defer one tick so the toggle click doesn't immediately close.
    const id = window.setTimeout(() => {
      window.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-7 items-center justify-center rounded-full ring-2 ring-transparent transition-[box-shadow] duration-120 ease-out-quart hover:ring-border focus-visible:ring-accent-ring"
      >
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt=""
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <Avatar
            initials={user.initials}
            hue={user.hue}
            size="md"
            title={user.name ?? "Account"}
          />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] z-30 w-56 overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in"
        >
          <div className="px-3 py-2.5">
            <p className="truncate text-sm font-medium text-text">
              {user.name ?? "Signed in"}
            </p>
            {user.email && (
              <p className="truncate text-2xs text-text-faint">{user.email}</p>
            )}
          </div>

          <div className="border-t border-border-soft py-1">
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs text-text hover:bg-surface-2"
            >
              <SettingsIcon size={13} className="text-text-muted" />
              <span>Settings</span>
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                role="menuitem"
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-1.5 text-xs text-text hover:bg-surface-2",
                )}
              >
                <LogOut size={13} className="text-text-muted" />
                <span>Sign out</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
