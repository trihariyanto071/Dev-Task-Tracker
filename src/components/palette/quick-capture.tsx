// Quick Capture modal. Cmd+Shift+N anywhere → modal with title + 3 chip pickers
// (Type, Status, Project) + submit. Stay-open batch flow: submit clears title
// but keeps chip selections, focus returns to title.

"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, CornerDownLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { Kbd } from "@/components/ui/kbd";
import {
  STATUS_LABEL,
  STATUS_ORDER,
  TYPE_LABEL,
  type TaskStatus,
  type TaskType,
} from "@/lib/types";

type Project = { id: string; name: string; key: string };

const TYPE_OPTIONS: TaskType[] = ["FEATURE", "BUG", "CHORE", "REFACTOR"];

export function QuickCapture({
  open,
  onOpenChange,
  authorId,
  project,
  projects = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  authorId: string | null;
  project: Project | null;
  projects?: Project[];
}) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<TaskType>("FEATURE");
  const [status, setStatus] = useState<TaskStatus>("BACKLOG");
  // Selected project: defaults to current page's project, but user can switch.
  const [selectedProject, setSelectedProject] = useState<Project | null>(project);
  const [creating, setCreating] = useState(false);
  const [justCreated, setJustCreated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState<"type" | "status" | "project" | null>(null);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);

  // Reset/focus on open. Also re-sync the selected project to whichever
  // project the page is currently in (so opening from /p/WEB/board defaults
  // to WEB even if the user previously switched it inside Quick Capture).
  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => titleRef.current?.focus(), 30);
      setError(null);
      setSelectedProject(project);
      return () => window.clearTimeout(id);
    } else {
      setPickerOpen(null);
      setTitle("");
      setJustCreated(null);
      setError(null);
    }
  }, [open, project]);

  // Lock body scroll while open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Esc closes (or closes picker first if open).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (pickerOpen) {
        e.preventDefault();
        setPickerOpen(null);
      } else {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange, pickerOpen]);

  // Outside-click closes any open picker (type / status / project).
  useEffect(() => {
    if (!pickerOpen) return;
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t || !t.closest(`[data-picker="${pickerOpen}"]`)) {
        setPickerOpen(null);
      }
    };
    const id = window.setTimeout(
      () => window.addEventListener("click", onClick),
      0,
    );
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("click", onClick);
    };
  }, [pickerOpen]);

  if (!open) return null;

  async function submit() {
    const t = title.trim();
    if (!t || creating || !authorId || !selectedProject) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          status,
          title: t,
          type,
          priority: "MEDIUM",
          authorId,
        }),
      });
      if (!res.ok) throw new Error("create failed");
      const real = (await res.json()) as { number: number };
      setTitle("");
      const code = `${selectedProject.key}-${real.number}`;
      // Caption persists until the user starts typing the next title.
      // No timeout — anti-double-submit, less surprising than fade-out
      // mid-thought.
      setJustCreated(code);
      // Notify visible board to merge the new task without a reload.
      window.dispatchEvent(new CustomEvent("devtrack:task-created"));
      titleRef.current?.focus();
    } catch {
      setError("Couldn't create. Try again.");
    } finally {
      setCreating(false);
    }
  }

  // Disabled state when context is missing (no current user / project).
  const ready = authorId !== null && selectedProject !== null;
  const projectOptions = projects.length > 0 ? projects : project ? [project] : [];

  return (
    <div
      role="dialog"
      aria-label="Quick capture"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-12 sm:pt-[18vh]"
    >
      {/* Solid backdrop, no blur */}
      <button
        type="button"
        aria-label="Close quick capture"
        tabIndex={-1}
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-bg/55 animate-fade-in"
      />

      <div className="relative z-10 w-full max-w-[520px] overflow-visible rounded-lg border border-border bg-surface shadow-ambient-lg animate-fade-in">
        <textarea
          ref={titleRef}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            // Clear the "Created DTR-X" caption as soon as the user resumes
            // typing — clearer signal than a fade-out timer.
            if (justCreated) setJustCreated(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={2}
          placeholder={ready ? "What needs to be done?" : "Loading…"}
          data-gramm="false"
          data-1p-ignore="true"
          suppressHydrationWarning
          disabled={creating || !ready}
          className={cn(
            "w-full resize-none border-0 bg-transparent px-5 py-4 text-lg font-medium leading-snug text-text",
            "placeholder:text-text-faint focus:outline-none",
          )}
        />

        {(justCreated || error) && (
          <div
            className={cn(
              "px-5 pb-2 text-2xs animate-fade-in nums",
              error ? "text-priority-urgent" : "text-text-faint",
            )}
          >
            {error ?? `Created ${justCreated}`}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 border-t border-border-soft px-3 py-2">
          <ChipPicker
            id="type"
            label={TYPE_LABEL[type]}
            isOpen={pickerOpen === "type"}
            onToggle={() => setPickerOpen(pickerOpen === "type" ? null : "type")}
            options={TYPE_OPTIONS.map((v) => ({
              value: v,
              label: TYPE_LABEL[v],
              indicator: <TypeDot type={v} />,
            }))}
            currentIndicator={<TypeDot type={type} />}
            onSelect={(v) => {
              setType(v as TaskType);
              setPickerOpen(null);
            }}
          />
          <ChipPicker
            id="status"
            label={STATUS_LABEL[status]}
            isOpen={pickerOpen === "status"}
            onToggle={() =>
              setPickerOpen(pickerOpen === "status" ? null : "status")
            }
            options={STATUS_ORDER.map((v) => ({
              value: v,
              label: STATUS_LABEL[v],
              indicator: <StatusDot status={v} />,
            }))}
            currentIndicator={<StatusDot status={status} />}
            onSelect={(v) => {
              setStatus(v as TaskStatus);
              setPickerOpen(null);
            }}
          />
          {/* Project picker. If only one project exists, still rendered but
              effectively a label. */}
          <ChipPicker
            id="project"
            label={selectedProject?.name ?? "Loading…"}
            isOpen={pickerOpen === "project"}
            onToggle={() =>
              setPickerOpen(pickerOpen === "project" ? null : "project")
            }
            options={projectOptions.map((p) => ({
              value: p.id,
              label: p.name,
              indicator: <ProjectMark />,
            }))}
            currentIndicator={<ProjectMark />}
            onSelect={(id) => {
              const next = projectOptions.find((p) => p.id === id);
              if (next) setSelectedProject(next);
              setPickerOpen(null);
            }}
          />

          <button
            type="button"
            onClick={() => void submit()}
            disabled={!title.trim() || creating || !ready}
            className={cn(
              "ml-auto inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors duration-120 ease-out-quart",
              title.trim() && !creating && ready
                ? "bg-accent text-bg hover:brightness-110"
                : "bg-surface-2 text-text-faint cursor-default",
            )}
          >
            <span>{creating ? "…" : "Add"}</span>
            <CornerDownLeft size={11} />
          </button>
        </div>
      </div>

      {/* Footer hint (separate from modal so it doesn't add height). */}
      <div className="absolute bottom-[18vh] left-1/2 -translate-x-1/2 text-2xs text-text-faint">
        <Kbd>Esc</Kbd> to close · <Kbd>↵</Kbd> to create
      </div>
    </div>
  );
}

// ── Chip picker ────────────────────────────────────────────────────────────

type ChipOption = {
  value: string;
  label: string;
  indicator: React.ReactNode;
};

function ChipPicker({
  id,
  label,
  isOpen,
  onToggle,
  options,
  currentIndicator,
  onSelect,
}: {
  id: string;
  label: string;
  isOpen: boolean;
  onToggle: () => void;
  options: ChipOption[];
  currentIndicator: React.ReactNode;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="relative" data-picker={id}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded border px-2 text-xs font-medium transition-colors duration-120 ease-out-quart",
          isOpen
            ? "border-accent-ring bg-surface-2 text-text"
            : "border-border bg-surface-2/50 text-text hover:bg-surface-2",
        )}
      >
        {currentIndicator}
        {label}
        <ChevronDown
          size={11}
          className={cn(
            "text-text-faint transition-transform duration-120 ease-out-quart",
            isOpen && "rotate-180",
          )}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full z-20 mt-1.5 min-w-[10rem] overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in">
          <ul role="listbox" className="py-1">
            {options.map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  onClick={() => onSelect(o.value)}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-xs text-text hover:bg-surface-2"
                >
                  {o.indicator}
                  <span>{o.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Indicators ─────────────────────────────────────────────────────────────

const TYPE_COLOR: Record<TaskType, string> = {
  BUG: "bg-priority-urgent",
  FEATURE: "bg-status-todo",
  CHORE: "bg-text-faint",
  REFACTOR: "bg-status-done",
};

function TypeDot({ type }: { type: TaskType }) {
  return (
    <span
      className={cn("h-1.5 w-1.5 rounded-full", TYPE_COLOR[type])}
      aria-hidden
    />
  );
}

const STATUS_COLOR: Record<TaskStatus, string> = {
  BACKLOG: "bg-status-backlog",
  TODO: "bg-status-todo",
  IN_PROGRESS: "bg-status-progress",
  REVIEW: "bg-status-review",
  DONE: "bg-status-done",
};

function StatusDot({ status }: { status: TaskStatus }) {
  return (
    <span
      className={cn("h-1.5 w-1.5 rounded-full", STATUS_COLOR[status])}
      aria-hidden
    />
  );
}

function ProjectMark() {
  return (
    <span
      className="inline-block h-1.5 w-1.5 rotate-45 bg-accent"
      aria-hidden
    />
  );
}
