// Top bar: project breadcrumb · sprint selector · search · filter · +Task · team.
// Density target: scannable in <0.3s. No second emphasis color.
//
// Project breadcrumb is the canonical surface for project metadata —
// description, docs URL, GitHub URL all live in a popover anchored on the
// project name. (Earlier this lived in a third chrome strip below the topbar;
// removing that strip reclaims 36px and reads quieter.)

"use client";

import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ExternalLink,
  FileText,
  Github,
  Menu,
  Plus,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { UserMenu } from "@/components/auth/user-menu";
import { useKeyboard } from "@/components/palette/keyboard-provider";

type Member = { id: string; name: string; initials: string; hue: number };

type SessionUser = {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  initials: string;
  hue: number;
};

export function TopBar({
  projectName,
  projectKey,
  projectDescription,
  projectDocsUrl,
  projectGithubUrl,
  sprintName,
  daysLeft,
  team: _team,
  sessionUser,
}: {
  projectName: string;
  projectKey: string;
  projectDescription: string | null;
  projectDocsUrl: string | null;
  projectGithubUrl: string | null;
  sprintName: string;
  daysLeft: number;
  team: Member[];
  sessionUser: SessionUser;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { openPalette, openCapture } = useKeyboard();

  // Wire the global '/' shortcut: KeyboardProvider dispatches a window event,
  // we focus the input and select existing text.
  useEffect(() => {
    const onFocus = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("devtrack:focus-search", onFocus);
    return () => window.removeEventListener("devtrack:focus-search", onFocus);
  }, []);

  const hasMeta =
    Boolean(projectDescription) ||
    Boolean(projectDocsUrl) ||
    Boolean(projectGithubUrl);

  return (
    <header className="flex h-14 items-center gap-2 border-b border-border bg-bg px-3 sm:px-4">
      {/* Hamburger: visible only when sidebar is hidden (below lg). */}
      <button
        type="button"
        aria-label="Open navigation"
        onClick={() =>
          window.dispatchEvent(new CustomEvent("devtrack:toggle-sidebar"))
        }
        className="-ml-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text lg:hidden"
      >
        <Menu size={16} />
      </button>

      {/* Breadcrumb. Project name is clickable when meta exists. */}
      <div className="flex items-center gap-2 text-sm">
        <ProjectBreadcrumb
          name={projectName}
          projectKey={projectKey}
          description={projectDescription}
          docsUrl={projectDocsUrl}
          githubUrl={projectGithubUrl}
          hasMeta={hasMeta}
        />
        <span className="hidden text-text-faint sm:inline">/</span>
        <span className="hidden text-text-muted sm:inline">Board</span>
      </div>

      {/* Sprint selector (hidden on small screens — minor surface) */}
      <button
        type="button"
        className="ml-2 hidden items-center gap-1.5 rounded border border-border bg-surface px-2 py-1 text-xs text-text hover:bg-surface-2 transition-colors duration-120 ease-out-quart sm:inline-flex"
      >
        <span className="font-medium">{sprintName}</span>
        {sprintName !== "No active sprint" && (
          <span className="text-text-faint nums">· {daysLeft}d left</span>
        )}
        <ChevronDown size={13} className="text-text-faint" />
      </button>

      {/* Search */}
      <div className="ml-auto flex items-center gap-2">
        <label className="relative">
          <Search
            size={13}
            className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-text-faint"
          />
          <input
            ref={inputRef}
            type="search"
            placeholder="Search tasks…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Disable extension hooks (Grammarly, 1Password, etc) on this input.
            data-1p-ignore="true"
            data-lpignore="true"
            data-form-type="other"
            data-gramm="false"
            suppressHydrationWarning
            className={cn(
              "h-7 w-32 rounded border border-border bg-surface pl-7 pr-7 text-xs text-text sm:w-56",
              "placeholder:text-text-faint focus:border-accent-ring focus:outline-none focus:bg-surface-2",
              "transition-colors duration-120 ease-out-quart",
            )}
          />
          <kbd className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded border border-border-soft px-1 py-0.5 font-mono text-[9px] font-medium text-text-faint nums">
            /
          </kbd>
        </label>

        <button
          type="button"
          onClick={openPalette}
          className="hidden h-7 items-center gap-1.5 rounded border border-border bg-surface px-2 text-xs text-text-muted hover:bg-surface-2 hover:text-text transition-colors duration-120 ease-out-quart md:inline-flex"
          aria-label="Open command palette"
          title="Command palette (Cmd+K)"
        >
          <span className="font-mono nums">⌘ K</span>
        </button>

        <ThemeToggle />

        {/* Primary CTA. Different intent from per-column inline form: this
            opens Quick Capture (defaults to Backlog), the column form
            commits to its own status. */}
        <button
          type="button"
          onClick={openCapture}
          className="inline-flex h-7 items-center gap-1.5 rounded bg-accent px-2.5 text-xs font-medium text-bg transition-[filter] duration-120 ease-out-quart hover:brightness-110"
          aria-label="New task"
          title="New task (⌘⇧N)"
        >
          <Plus size={13} />
          <span className="hidden sm:inline">New task</span>
        </button>

        <UserMenu user={sessionUser} />
      </div>
    </header>
  );
}

// ── Project breadcrumb + meta popover ────────────────────────────────────

function ProjectBreadcrumb({
  name,
  projectKey,
  description,
  docsUrl,
  githubUrl,
  hasMeta,
}: {
  name: string;
  projectKey: string;
  description: string | null;
  docsUrl: string | null;
  githubUrl: string | null;
  hasMeta: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Outside-click + Esc close.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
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

  // No metadata to show — render plain non-clickable name. The breadcrumb
  // shouldn't dangle a chevron when there's nothing to reveal.
  if (!hasMeta) {
    return <span className="font-medium text-text">{name}</span>;
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Project details"
        className={cn(
          "inline-flex items-center gap-1 rounded -mx-1 px-1 py-0.5 font-medium text-text transition-colors duration-120 ease-out-quart hover:bg-surface-2",
          open && "bg-surface-2",
        )}
      >
        <span>{name}</span>
        {/* No rotation on open — `aria-expanded` + `bg-surface-2` button-bg
            already signal state. Filter chip ChevronDown doesn't rotate
            either; consistent affordance for "this opens" across the app. */}
        <ChevronDown size={12} className="text-text-faint" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${name} details`}
          className="absolute left-0 top-full z-30 mt-1 w-80 overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in"
        >
          <div className="px-4 py-3">
            <div className="flex items-baseline gap-2">
              <h2 className="text-sm font-semibold text-text">{name}</h2>
              <span className="font-mono text-2xs text-text-faint nums">
                {projectKey}
              </span>
            </div>

            {description && (
              <p className="mt-2 text-xs leading-relaxed text-text-muted">
                {description}
              </p>
            )}

            {(docsUrl || githubUrl) && (
              <div className="mt-3 flex flex-wrap gap-1">
                {docsUrl && (
                  <MetaLink href={docsUrl} icon={<FileText size={11} />} label="Docs" />
                )}
                {githubUrl && (
                  <MetaLink href={githubUrl} icon={<Github size={11} />} label="Repo" />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetaLink({
  href,
  icon,
  label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex h-7 items-center gap-1.5 rounded border border-border bg-bg px-2 text-xs text-text-muted hover:bg-surface-2 hover:text-text transition-colors duration-120 ease-out-quart"
    >
      {icon}
      <span>{label}</span>
      <ExternalLink
        size={9}
        className="text-text-faint group-hover:text-text-muted"
        aria-hidden
      />
    </a>
  );
}
