// Sidebar nav: logo + primary nav + project + team + signed-in user card.
// Quiet by design — recedes. Active item carries an accent icon (NOT a
// side-stripe accent border per the absolute ban).
//
// Responsive: behaves as a fixed slide-in drawer below 1024px (`lg`). Above
// that, it docks permanently as a flex column. Toggle via the hamburger in
// TopBar, which dispatches `devtrack:toggle-sidebar`.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, LayoutGrid, Calendar, BarChart3, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProjectSwitcher } from "@/components/sidebar/project-switcher";
import type { ProjectSummary } from "@/lib/project";

type NavItem = { label: string; icon: typeof Inbox; surface: "inbox" | "board" | "sprints" | "reports" };

const PRIMARY: NavItem[] = [
  { surface: "inbox",   label: "Inbox",   icon: Inbox },
  { surface: "board",   label: "Board",   icon: LayoutGrid },
  { surface: "sprints", label: "Sprints", icon: Calendar },
  { surface: "reports", label: "Reports", icon: BarChart3 },
];

/** Resolve the href for a sidebar nav item.
 *  - Inbox + Sprints + Reports are global (cross-project).
 *  - Board is project-scoped — needs /p/[activeProjectKey]. */
function navHref(surface: NavItem["surface"], activeProjectKey: string): string {
  if (surface === "inbox") return "/inbox";
  if (surface === "sprints") return "/sprints";
  if (surface === "reports") return "/reports";
  return `/p/${activeProjectKey}/board`;
}

/** Active when the current pathname matches the nav surface. The global
 *  /sprints and /reports routes match BOTH the global path AND any
 *  per-project drill-in (/p/[key]/sprints) so the nav stays highlighted
 *  during planning. */
function isActiveNav(pathname: string, surface: NavItem["surface"], activeProjectKey: string): boolean {
  if (surface === "inbox") {
    return pathname === "/inbox" || pathname.startsWith("/inbox/");
  }
  if (surface === "sprints") {
    return (
      pathname === "/sprints" ||
      pathname.startsWith("/sprints/") ||
      /^\/p\/[^/]+\/sprints(\/.*)?$/.test(pathname)
    );
  }
  if (surface === "reports") {
    return pathname === "/reports" || pathname.startsWith("/reports/");
  }
  // Board — project-scoped.
  const expected = `/p/${activeProjectKey}/board`;
  return pathname === expected || pathname.startsWith(`${expected}/`);
}

type SessionUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  initials?: string;
  hue?: number;
};

export function Sidebar({
  activeProjectName,
  activeProjectKey,
  projects,
  team,
  sessionUser,
}: {
  activeProjectName: string;
  activeProjectKey: string;
  projects: ProjectSummary[];
  team: { id: string; name: string; initials: string; hue: number }[];
  sessionUser: SessionUser;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Hamburger in TopBar dispatches this event.
  useEffect(() => {
    const onToggle = () => setOpen((v) => !v);
    const onClose = () => setOpen(false);
    window.addEventListener("devtrack:toggle-sidebar", onToggle);
    window.addEventListener("devtrack:close-sidebar", onClose);
    return () => {
      window.removeEventListener("devtrack:toggle-sidebar", onToggle);
      window.removeEventListener("devtrack:close-sidebar", onClose);
    };
  }, []);

  // Esc closes the drawer (only matters on small screens since lg is permanent).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Backdrop, only visible when drawer is open on small screens. */}
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-bg/55 animate-fade-in lg:hidden"
        />
      )}

      <aside
        className={cn(
          // Mobile / tablet (default): fixed drawer that slides from the left.
          "fixed left-0 top-0 z-50 flex h-screen w-60 shrink-0 flex-col border-r border-border bg-bg",
          "transition-transform duration-200 ease-out-quart",
          open ? "translate-x-0 shadow-ambient-lg" : "-translate-x-full",
          // Desktop: docked permanently, no transform.
          "lg:relative lg:z-auto lg:translate-x-0 lg:shadow-none",
        )}
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between px-4">
          <Link
            href="/"
            className="group flex items-center gap-2"
            onClick={() => setOpen(false)}
          >
            <Logo />
            <span className="text-base font-semibold tracking-tight text-text">DevTrack</span>
          </Link>

          {/* Close button on mobile drawer */}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
            className="-mr-1 inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text lg:hidden"
          >
            <X size={14} />
          </button>
        </div>

        {/* Primary nav */}
        <nav className="px-2 py-1" onClick={() => setOpen(false)}>
          <ul className="space-y-px">
            {PRIMARY.map((it) => {
              const href = navHref(it.surface, activeProjectKey);
              return (
                <li key={it.surface}>
                  <NavLink
                    href={href}
                    label={it.label}
                    icon={it.icon}
                    active={isActiveNav(pathname, it.surface, activeProjectKey)}
                  />
                </li>
              );
            })}
          </ul>
        </nav>

        <SectionHeader>Project</SectionHeader>
        <ProjectSwitcher
          activeKey={activeProjectKey}
          activeName={activeProjectName}
          projects={projects}
        />

        <SectionHeader className="mt-2">Team</SectionHeader>
        <div className="px-3 pb-4">
          <ul className="space-y-1.5">
            {team.slice(0, 6).map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-2 px-1 py-0.5 text-xs text-text-muted"
              >
                <span
                  // Bumped from 16px → 20px so initials are actually legible.
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium tracking-wide"
                  style={{
                    background: `oklch(28% 0.04 ${m.hue})`,
                    color: `oklch(85% 0.06 ${m.hue})`,
                  }}
                >
                  {m.initials}
                </span>
                <span className="truncate">{m.name}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer: signed-in user card. Click → /settings. Replaces the
            former orphan "Settings" nav link (Settings is still reachable
            here by clicking the card, plus from the topbar UserMenu on /board). */}
        <div className="mt-auto border-t border-border-soft p-2" onClick={() => setOpen(false)}>
          <UserCard user={sessionUser} />
        </div>
      </aside>
    </>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Inbox;
  active?: boolean;
}) {
  return (
    <Link
      // href is built dynamically per active project — typedRoutes can't
      // statically resolve it, so cast through `as never`.
      href={href as never}
      className={cn(
        "group flex items-center gap-2.5 rounded px-2 py-1.5 text-sm transition-colors duration-120 ease-out-quart",
        active
          ? "bg-surface-2 font-medium text-text"
          : "text-text-muted hover:bg-surface-2/60 hover:text-text",
      )}
    >
      <Icon
        size={15}
        className={cn(
          "shrink-0",
          active ? "text-accent" : "text-text-faint group-hover:text-text-muted",
        )}
      />
      <span>{label}</span>
    </Link>
  );
}

function SectionHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "px-3 pb-1.5 pt-3 text-2xs font-medium text-text-faint",
        className,
      )}
    >
      {children}
    </div>
  );
}

// Compact user card. Click anywhere → /settings. Avatar (image or monogram)
// + name + truncated email. Replaces the standalone "Settings" link in the
// footer so the sidebar always shows "who am I" alongside its nav.
function UserCard({ user }: { user: SessionUser }) {
  const initials = user.initials ?? "??";
  const hue = user.hue ?? 245;
  const display = user.name ?? user.email ?? "Account";

  return (
    <Link
      href="/settings"
      className="group flex items-center gap-2.5 rounded px-2 py-1.5 transition-colors duration-120 ease-out-quart hover:bg-surface-2"
    >
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={user.image}
          alt=""
          className="h-7 w-7 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-medium"
          style={{
            background: `oklch(28% 0.04 ${hue})`,
            color: `oklch(85% 0.06 ${hue})`,
          }}
        >
          {initials}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-text">{display}</p>
        {user.email && user.email !== display && (
          <p className="truncate text-[10px] text-text-faint">{user.email}</p>
        )}
      </div>
    </Link>
  );
}

// Quiet diamond glyph in accent — the only "logo" on the sidebar.
function Logo() {
  return (
    <span
      className="inline-flex h-5 w-5 items-center justify-center rounded-sm"
      style={{ background: "var(--accent-soft)" }}
    >
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" aria-hidden>
        <path
          d="M12 2 L22 12 L12 22 L2 12 Z"
          stroke="var(--accent)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
