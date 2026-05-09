// Command palette. Navigation-only scope per shape brief. cmdk-driven.
// Modal centered, max-w 600, backdrop bg-bg/50 (NO blur per No-Glass Rule).
// Open via Cmd+K. Esc closes. Selecting a command runs the action and closes.

"use client";

import { useEffect } from "react";
import { Command } from "cmdk";
import {
  Inbox,
  LayoutGrid,
  Calendar,
  BarChart3,
  Settings,
  HelpCircle,
  Plus,
  Sun,
  Moon,
  CornerDownLeft,
  ArrowUpDown,
} from "lucide-react";
import { Kbd, KbdSequence } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShowShortcuts: () => void;
  onNewTask: () => void;
};

export function CommandPalette({
  open,
  onOpenChange,
  onShowShortcuts,
  onNewTask,
}: Props) {
  // Lock background scroll when palette is open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  function run(action: () => void) {
    action();
    onOpenChange(false);
  }

  function go(path: string) {
    run(() => window.location.assign(path));
  }

  function toggleTheme() {
    const isDark = document.documentElement.classList.contains("dark");
    const next = isDark ? "light" : "dark";
    if (next === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    try {
      localStorage.setItem("devtrack-theme", next);
    } catch {
      /* private mode */
    }
  }

  return (
    <div
      role="dialog"
      aria-label="Command palette"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-8 sm:pt-[14vh]"
    >
      {/* Backdrop. Solid desaturated tint, NO blur. */}
      <button
        type="button"
        aria-label="Close palette"
        tabIndex={-1}
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-bg/55 animate-fade-in"
      />

      <Command
        label="Command Menu"
        className={cn(
          "relative z-10 w-full max-w-[600px] overflow-hidden rounded-lg border border-border bg-surface shadow-ambient-lg",
          "animate-fade-in",
        )}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onOpenChange(false);
          }
        }}
      >
        <Command.Input
          placeholder="Search commands…"
          autoFocus
          data-gramm="false"
          data-1p-ignore="true"
          className={cn(
            "w-full bg-transparent px-4 py-3.5 text-sm text-text",
            "placeholder:text-text-faint focus:outline-none",
            "border-0 border-b border-border-soft",
          )}
        />

        <Command.List
          className="max-h-[420px] overflow-y-auto px-1.5 py-1.5"
          aria-busy="false"
        >
          <Command.Empty className="px-4 py-8 text-center text-xs text-text-faint">
            No matches. Press{" "}
            <Kbd className="mx-0.5">Esc</Kbd> to close.
          </Command.Empty>

          <Group label="Create">
            <Item icon={<Plus size={14} />} onSelect={() => run(onNewTask)}>
              New task…
              <span className="inline-flex items-center gap-1">
                <Kbd>⌘</Kbd>
                <Kbd>⇧</Kbd>
                <Kbd>N</Kbd>
              </span>
            </Item>
          </Group>

          <Group label="Navigate">
            <Item icon={<Inbox size={14} />} onSelect={() => go("/inbox")}>
              Go to Inbox
              <KbdSequence keys={["G", "I"]} />
            </Item>
            <Item icon={<LayoutGrid size={14} />} onSelect={() => go("/board")}>
              Go to Board
              <KbdSequence keys={["G", "B"]} />
            </Item>
            <Item icon={<Calendar size={14} />} onSelect={() => go("/sprints")}>
              Go to Sprints
              <KbdSequence keys={["G", "S"]} />
            </Item>
            <Item icon={<BarChart3 size={14} />} onSelect={() => go("/reports")}>
              Go to Reports
              <KbdSequence keys={["G", "R"]} />
            </Item>
            <Item icon={<Settings size={14} />} onSelect={() => go("/settings")}>
              Go to Settings
              <KbdSequence keys={["G", "T"]} />
            </Item>
          </Group>

          <Group label="View">
            <Item icon={<ThemeIcon />} onSelect={() => run(toggleTheme)}>
              Toggle theme
            </Item>
          </Group>

          <Group label="Help">
            <Item icon={<HelpCircle size={14} />} onSelect={() => run(onShowShortcuts)}>
              Show keyboard shortcuts
              <Kbd>?</Kbd>
            </Item>
          </Group>
        </Command.List>

        <footer className="flex items-center justify-between border-t border-border-soft px-3 py-2 text-2xs text-text-faint">
          <span className="inline-flex items-center gap-1.5">
            <ArrowUpDown size={11} />
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CornerDownLeft size={11} />
            <span>Open</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>Esc</Kbd>
            <span>Close</span>
          </span>
        </footer>
      </Command>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Command.Group
      heading={label}
      className={cn(
        "px-1 py-1",
        // cmdk renders the heading as a span before children; style via :global pattern
        "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-2",
        "[&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-text-faint",
      )}
    >
      {children}
    </Command.Group>
  );
}

function Item({
  icon,
  children,
  onSelect,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onSelect: () => void;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className={cn(
        "flex cursor-pointer items-center gap-2.5 rounded px-3 py-2 text-sm text-text",
        "data-[selected=true]:bg-accent-soft data-[selected=true]:text-text",
        "transition-colors duration-120 ease-out-quart",
      )}
    >
      <span className="text-text-muted">{icon}</span>
      <span className="flex-1">
        {Array.isArray(children) ? children[0] : children}
      </span>
      {/* Trailing kbd (last child) when present */}
      {Array.isArray(children) && children.length > 1 && (
        <span className="ml-auto">{children.slice(1)}</span>
      )}
    </Command.Item>
  );
}

function ThemeIcon() {
  // Render the icon that opposes current state, so the affordance reads
  // "what you'll get". Gracefully degrade if not mounted yet.
  if (typeof document === "undefined") return <Sun size={14} />;
  const isDark = document.documentElement.classList.contains("dark");
  return isDark ? <Sun size={14} /> : <Moon size={14} />;
}
