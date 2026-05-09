// Pill — small label chip. No fill by default (per anti-rainbow rule);
// status pills carry a leading dot of color, not a background tint.

import { cn } from "@/lib/utils";
import type { TaskStatus, Priority, TaskType } from "@/lib/types";

const statusDot: Record<TaskStatus, string> = {
  BACKLOG: "bg-status-backlog",
  TODO: "bg-status-todo",
  IN_PROGRESS: "bg-status-progress",
  REVIEW: "bg-status-review",
  DONE: "bg-status-done",
};

const priorityClass: Record<Priority, string> = {
  LOW: "bg-priority-low",
  MEDIUM: "bg-priority-medium",
  HIGH: "bg-priority-high",
  URGENT: "bg-priority-urgent",
};

export function StatusPill({ status, label }: { status: TaskStatus; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border-soft bg-surface-2/40 px-2 py-0.5 text-2xs font-medium text-text">
      <span className={cn("h-1.5 w-1.5 rounded-full", statusDot[status])} />
      {label}
    </span>
  );
}

export function PriorityDot({ priority, label }: { priority: Priority; label?: string }) {
  return (
    <span
      title={label ?? priority}
      className="inline-flex items-center gap-1.5 text-2xs text-text-muted"
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", priorityClass[priority])} />
      {label && <span>{label}</span>}
    </span>
  );
}

// Type indicator dot only. Label text stays neutral so 30 cards on a board
// don't compete with Considered Steel for the 10% rule.
const typeBg: Record<TaskType, string> = {
  BUG:      "bg-priority-urgent",
  FEATURE:  "bg-status-todo",
  CHORE:    "bg-text-faint",
  REFACTOR: "bg-status-done",
};

export function TypeTag({ type, label }: { type: TaskType; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-2xs text-text-muted">
      <span className={cn("h-1.5 w-1.5 rounded-full", typeBg[type])} />
      <span className="font-medium">{label}</span>
    </span>
  );
}
