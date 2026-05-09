// Board filter logic. Pure functions: parse URL ↔ filter state, apply filter
// to a task list. Lives outside React so it's testable and the board client
// can apply it during render.
//
// URL contract (all fields optional, comma-separated):
//   ?assignee=cuid1,cuid2,me     ← "me" is a runtime-resolved sentinel
//   ?priority=LOW,MEDIUM,HIGH,URGENT
//   ?type=BUG,FEATURE,CHORE,REFACTOR
//   ?label=mobile,a11y
//
// Composition: OR within a dimension, AND across dimensions.

import type { BoardTask, Priority, TaskType } from "@/lib/types";

export const ME_SENTINEL = "me";

export type BoardFilter = {
  /** User ids OR the "me" sentinel. Empty = no filter on this dimension. */
  assigneeIds: string[];
  priorities: Priority[];
  types: TaskType[];
  /** Free-form label strings. Match is case-insensitive equality. */
  labels: string[];
};

export const EMPTY_FILTER: BoardFilter = {
  assigneeIds: [],
  priorities: [],
  types: [],
  labels: [],
};

const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const TYPES: TaskType[] = ["BUG", "FEATURE", "CHORE", "REFACTOR"];

/** True if no filter is applied — short-circuits applyFilter to identity. */
export function isEmptyFilter(f: BoardFilter): boolean {
  return (
    f.assigneeIds.length === 0 &&
    f.priorities.length === 0 &&
    f.types.length === 0 &&
    f.labels.length === 0
  );
}

/** Total active dimension count — used for the "N filters" badge / clear-all
 *  visibility threshold. Counts dimensions, not values. */
export function activeDimensionCount(f: BoardFilter): number {
  return (
    (f.assigneeIds.length > 0 ? 1 : 0) +
    (f.priorities.length > 0 ? 1 : 0) +
    (f.types.length > 0 ? 1 : 0) +
    (f.labels.length > 0 ? 1 : 0)
  );
}

/** Read the filter from a URLSearchParams. Unknown enum values are dropped
 *  silently — better to render a partial filter than to error on a stale URL. */
export function filterFromSearchParams(sp: URLSearchParams): BoardFilter {
  const csvList = (key: string): string[] =>
    (sp.get(key) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  return {
    assigneeIds: csvList("assignee"),
    priorities: csvList("priority").filter((v): v is Priority =>
      (PRIORITIES as string[]).includes(v),
    ),
    types: csvList("type").filter((v): v is TaskType =>
      (TYPES as string[]).includes(v),
    ),
    labels: csvList("label"),
  };
}

/** Apply filter changes to a URLSearchParams instance — mutates it.
 *  Empty dimensions get their key removed entirely (no `?priority=` empty). */
export function writeFilterToSearchParams(
  sp: URLSearchParams,
  f: BoardFilter,
): void {
  const setOrDelete = (key: string, values: string[]) => {
    if (values.length === 0) sp.delete(key);
    else sp.set(key, values.join(","));
  };
  setOrDelete("assignee", f.assigneeIds);
  setOrDelete("priority", f.priorities);
  setOrDelete("type", f.types);
  setOrDelete("label", f.labels);
}

/** Apply the filter to a task list. `currentUserId` resolves the "me"
 *  sentinel — if the user isn't loaded yet (null), "me" matches no one. */
export function applyFilter(
  tasks: BoardTask[],
  filter: BoardFilter,
  currentUserId: string | null,
): BoardTask[] {
  if (isEmptyFilter(filter)) return tasks;

  // Resolve "me" once up front; cheaper than checking inside the loop.
  const resolvedAssignees = filter.assigneeIds.map((id) =>
    id === ME_SENTINEL ? currentUserId : id,
  );

  const lowercaseLabels = filter.labels.map((l) => l.toLowerCase());

  return tasks.filter((t) => {
    // Within-dimension OR, across-dimension AND.
    if (resolvedAssignees.length > 0) {
      // Each filter value either matches the task's assignee or, for
      // "Unassigned" (encoded as the literal "unassigned"), matches null.
      const wantsUnassigned = resolvedAssignees.includes("unassigned");
      const idMatches =
        t.assigneeId !== null && resolvedAssignees.includes(t.assigneeId);
      if (!(idMatches || (wantsUnassigned && t.assigneeId === null))) {
        return false;
      }
    }

    if (filter.priorities.length > 0 && !filter.priorities.includes(t.priority)) {
      return false;
    }

    if (filter.types.length > 0 && !filter.types.includes(t.type)) {
      return false;
    }

    if (lowercaseLabels.length > 0) {
      const taskLabelsLower = t.labels.map((l) => l.toLowerCase());
      const intersect = lowercaseLabels.some((l) =>
        taskLabelsLower.includes(l),
      );
      if (!intersect) return false;
    }

    return true;
  });
}

/** Convenience for chip display: "Alice", "Alice, Bob", "Alice +2". */
export function summariseValues(labels: string[], maxInline = 2): string {
  if (labels.length === 0) return "";
  if (labels.length <= maxInline) return labels.join(", ");
  return `${labels[0]} +${labels.length - 1}`;
}
