// Sidebar project switcher. Dropdown listing all projects + a link to
// create a new one. Switching navigates to the same surface in the new
// project (e.g. /p/DTR/reports → /p/WEB/reports).

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Plus, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProjectSummary } from "@/lib/project";

/** Map current path under /p/[active]/X to /p/[next]/X. Falls back to /board
 *  when current path isn't a project sub-route. */
function projectSwitchHref(currentPath: string, nextKey: string): string {
  const segments = currentPath.split("/");
  // /p/[active]/[surface]/...
  if (segments[1] === "p" && segments[2] && segments[3]) {
    return `/p/${nextKey}/${segments[3]}`;
  }
  return `/p/${nextKey}/board`;
}

export function ProjectSwitcher({
  activeKey,
  activeName,
  projects,
}: {
  activeKey: string;
  activeName: string;
  projects: ProjectSummary[];
}) {
  const router = useRouter();
  const pathname = usePathname();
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

  return (
    <div ref={wrapRef} className="relative px-2">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className="group flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm text-text hover:bg-surface-2"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">{activeName}</span>
        <span className="font-mono text-[10px] text-text-faint nums">{activeKey}</span>
        <ChevronDown
          size={11}
          className={cn(
            "shrink-0 text-text-faint transition-transform duration-120 ease-out-quart",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-2 right-2 top-full z-30 mt-1 overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in"
        >
          <ul className="max-h-64 overflow-y-auto py-1">
            {projects.map((p) => {
              const isActive = p.key === activeKey;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      setOpen(false);
                      if (!isActive) {
                        // Dynamic href built from pathname + project key —
                        // typedRoutes can't statically resolve, cast through.
                        router.push(projectSwitchHref(pathname, p.key) as never);
                      }
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs",
                      isActive
                        ? "bg-surface-2 text-text"
                        : "text-text-muted hover:bg-surface-2/60 hover:text-text",
                    )}
                  >
                    <span
                      aria-hidden
                      className="flex h-3 w-3 shrink-0 items-center justify-center"
                    >
                      {isActive && <Check size={11} className="text-accent" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    <span className="font-mono text-[10px] text-text-faint nums">{p.key}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-border-soft py-1">
            <Link
              href="/settings#projects"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs text-text-muted hover:bg-surface-2 hover:text-text"
            >
              <Plus size={12} />
              <span>New project</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
