// Board client component. Owns drag-drop state and optimistic updates.
// Renders 5 columns, manages selected-task state for the side panel.

"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
  getFirstCollision,
  type CollisionDetection,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Column } from "./column";
import { TaskCard } from "./task-card";
import { FilterBar } from "./filter-bar";
import { TaskPanel } from "@/components/panel/task-panel";
import { useKeyboard } from "@/components/palette/keyboard-provider";
import { useToast } from "@/components/ui/toast";
import { useGlobalHotkey, isInputElement } from "@/hooks/use-global-hotkey";
import { STATUS_ORDER, STATUS_LABEL } from "@/lib/types";
import type { TaskStatus, BoardTask, TaskDetail } from "@/lib/types";
import {
  EMPTY_FILTER,
  applyFilter,
  filterFromSearchParams,
  isEmptyFilter,
  writeFilterToSearchParams,
  type BoardFilter,
} from "@/lib/board-filter";
import { cn } from "@/lib/utils";

type Props = {
  initialTasks: BoardTask[];
  projectId: string;
  projectKey: string;
  authorId: string;
  team: { id: string; name: string; initials: string; hue: number }[];
};

// Compact key representing which filter dimensions are currently active.
// Used by updateFilter() to decide between pushState (set changed = chip
// added/removed) and replaceState (set unchanged = values toggled inside
// an already-active dimension).
function activeDimKey(f: BoardFilter): string {
  return (
    (f.assigneeIds.length > 0 ? "a" : "") +
    (f.priorities.length > 0 ? "p" : "") +
    (f.types.length > 0 ? "t" : "") +
    (f.labels.length > 0 ? "l" : "")
  );
}

export function BoardClient({
  initialTasks,
  projectId,
  projectKey,
  authorId,
  team,
}: Props) {
  const [tasks, setTasks] = useState<BoardTask[]>(initialTasks);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [panelData, setPanelData] = useState<TaskDetail | null>(null);
  const [panelLoading, setPanelLoading] = useState(false);
  // Keyboard-driven card focus (separate from mouse-click "selected").
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [activeColumn, setActiveColumn] = useState<TaskStatus>("BACKLOG");
  const { surfaceOpen } = useKeyboard();
  const toast = useToast();

  // Deep-link via ?task=DTR-42 (used by Inbox click-through).
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Filter state. Seeded from the URL on first render, syncs back via
  // history.replaceState (no server re-render — filter is pure client work
  // over already-fetched tasks). Reading initial value lazily so SSR and
  // first client render both see the same URL.
  const [filter, setFilter] = useState<BoardFilter>(() =>
    filterFromSearchParams(new URLSearchParams(searchParams.toString())),
  );
  const deepLinkRef = useRef<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      // PointerSensor handles mouse, pen, and touch via PointerEvents.
      // 6px distance threshold avoids accidental drag on click/tap.
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // Custom collision detection. The default `closestCorners` measures
  // distance between the active rect's corners and each droppable's corners
  // — for cross-column drops onto columns that are partially off-screen or
  // have very little content (empty columns), the source column's corners
  // can stay "closer" than the target's, blocking the drop. We instead:
  //   1. Try `pointerWithin` — cursor inside a droppable. Most intuitive
  //      for kanban drops; matches what the user "aimed at".
  //   2. Prefer column droppables when both a column and its inner sortable
  //      list match — drops on empty space inside a column should target
  //      the column, not the (empty) sortable.
  //   3. Fall back to `rectIntersection` for the case where the drag
  //      overlay overlaps a droppable but the cursor is outside (e.g.
  //      after autoScroll when cursor lags behind).
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) {
      // Prefer the COLUMN droppable when pointer is over an empty column
      // area (so an empty column reliably accepts drops, even if some
      // sortable wraps the same area).
      const columnHit = pointerCollisions.find((c) =>
        typeof c.id === "string" && c.id.startsWith("column:"),
      );
      // If only a card was hit (within a non-empty column), use it for
      // sortable reorder. If a column was hit, prefer it.
      return columnHit ? [columnHit, ...pointerCollisions] : pointerCollisions;
    }
    // Cursor outside any droppable (rare — happens during autoScroll lag).
    // Fall back to rect-intersection of the active drag rect.
    const intersections = rectIntersection(args);
    const first = getFirstCollision(intersections);
    return first ? [first] : [];
  }, []);

  // Apply filter BEFORE grouping. Drag-drop and create still operate on the
  // full `tasks` list — only the rendered subset is filtered. This means a
  // new task with status=TODO appears in the To Do column even if filter
  // doesn't match it (then disappears on next render). Acceptable trade-off:
  // simpler than partitioning the whole DnD pipeline.
  const filteredTasks = useMemo(
    () => applyFilter(tasks, filter, authorId),
    [tasks, filter, authorId],
  );

  // Group filtered tasks per column.
  const grouped = useMemo(() => {
    const map: Record<TaskStatus, BoardTask[]> = {
      BACKLOG: [],
      TODO: [],
      IN_PROGRESS: [],
      REVIEW: [],
      DONE: [],
    };
    for (const t of filteredTasks) map[t.status].push(t);
    for (const k of STATUS_ORDER) map[k].sort((a, b) => a.position - b.position);
    return map;
  }, [filteredTasks]);

  // Available labels across all (un-filtered) tasks — passed to FilterBar
  // so users can filter by labels they don't currently see.
  const availableLabels = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) for (const l of t.labels) set.add(l);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  // Track latest filter for the `updateFilter` callback so the callback
  // stays stable (no re-creation on every filter change) AND avoids running
  // the history side-effect inside a setState updater (which would fire
  // twice under StrictMode in dev).
  const filterRef = useRef(filter);
  useEffect(() => {
    filterRef.current = filter;
  }, [filter]);

  // Sync filter changes to the URL without triggering a server round-trip.
  //
  // Two history strategies depending on what kind of change this is:
  //   - `pushState` when the set of ACTIVE dimensions changes (chip added
  //     or removed). Browser-back then peels filters off one chip at a
  //     time, which matches user mental model.
  //   - `replaceState` when only values inside an already-active dimension
  //     toggle (clicking checkboxes within one picker). Otherwise five
  //     clicks in a picker session would create five history entries.
  //
  // Earlier this always used replaceState — back-button didn't undo any
  // filter change. Critique flagged as a real Heuristic-3 cost.
  const updateFilter = useCallback(
    (next: BoardFilter) => {
      const prevKey = activeDimKey(filterRef.current);
      const nextKey = activeDimKey(next);
      const isTransition = prevKey !== nextKey;

      setFilter(next);

      const sp = new URLSearchParams(window.location.search);
      writeFilterToSearchParams(sp, next);
      const qs = sp.toString();
      const url = qs
        ? `${window.location.pathname}?${qs}`
        : window.location.pathname;

      if (isTransition) {
        window.history.pushState(null, "", url);
      } else {
        window.history.replaceState(null, "", url);
      }
    },
    [],
  );

  // Browser back/forward → re-sync filter state from the URL. Without this
  // listener, popstate would update the URL but leave React's filter stale.
  useEffect(() => {
    const onPop = () => {
      const sp = new URLSearchParams(window.location.search);
      setFilter(filterFromSearchParams(sp));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) : null;

  const handleOpenTask = useCallback(async (task: BoardTask) => {
    setSelectedTaskId(task.id);
    // Sync keyboard focus to the clicked card so it gets the accent border.
    // Without this, only J/K-navigated cards get the highlight, and a
    // mouse-clicked card would have an open panel but no visual anchor on
    // the board side.
    setFocusedTaskId(task.id);
    setActiveColumn(task.status);
    setPanelLoading(true);
    setPanelData(null);
    try {
      const res = await fetch(
        `/api/tasks/by-code/${projectKey}/${task.number}`,
      );
      if (res.ok) {
        const detail = (await res.json()) as TaskDetail;
        setPanelData(detail);
      }
    } finally {
      setPanelLoading(false);
    }
  }, [projectKey]);

  const handleClosePanel = useCallback(() => {
    setSelectedTaskId(null);
    setPanelData(null);
    // Strip ?task= from URL so reload doesn't re-open.
    if (searchParams.get("task")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("task");
      const next = params.toString();
      // Cast through `as never` — pathname is a runtime string, typedRoutes
      // can't statically resolve it.
      router.replace((next ? `${pathname}?${next}` : pathname) as never);
    }
  }, [searchParams, router, pathname]);

  // Open panel for a task by display code ("DTR-42") — used by ?task= deep-link.
  const openTaskByCode = useCallback(
    async (code: string) => {
      const m = code.match(/^([A-Z]+)-(\d+)$/);
      if (!m) return;
      const projKey = m[1];
      const num = Number(m[2]);
      if (projKey !== projectKey) return; // wrong project, ignore

      // Try to find in already-loaded tasks first; fall back to server.
      const local = tasks.find((t) => t.number === num);
      if (local) {
        await handleOpenTask(local);
        setFocusedTaskId(local.id);
        setActiveColumn(local.status);
        return;
      }
      // Cold path: fetch directly. (Useful if tasks list pagination ever lands.)
      try {
        const res = await fetch(`/api/tasks/by-code/${projKey}/${num}`);
        if (!res.ok) return;
        const detail = (await res.json()) as TaskDetail;
        setSelectedTaskId(detail.id);
        setPanelData(detail);
      } catch {
        /* silent */
      }
    },
    [projectKey, tasks, handleOpenTask],
  );

  // Run deep-link logic once per ?task= value to avoid re-opening on close.
  useEffect(() => {
    const code = searchParams.get("task");
    if (!code || code === deepLinkRef.current) return;
    deepLinkRef.current = code;
    void openTaskByCode(code);
  }, [searchParams, openTaskByCode]);

  // Quick Capture creates tasks via /api/tasks; listen and merge into local state.
  useEffect(() => {
    const onCreated = async () => {
      // Re-fetch the board's task list (cheap with current data sizes).
      try {
        const url = new URL(window.location.origin + "/api/tasks");
        // No GET endpoint for board list yet — use a tiny inline fetch via the
        // existing project. For now, simplest reconcile: refresh page state by
        // reloading data from the server via a soft refresh.
        // If a future GET /api/tasks returns the list, swap to that here.
        // This is a best-effort merge that re-syncs on next interaction.
        // Skipping the fetch keeps things simple; the next drag/click triggers
        // a re-render anyway and the new task lands via server-side render
        // when the user navigates back. For Quick Capture flow most users
        // land on /board afterward — handled by router refresh.
        router.refresh();
      } catch {
        /* silent */
      }
    };
    window.addEventListener("devtrack:task-created", onCreated);
    return () => window.removeEventListener("devtrack:task-created", onCreated);
  }, [router]);

  const handleCreateTask = useCallback(async (status: TaskStatus, title: string) => {
    const tempId = `temp-${Date.now()}`;
    const lastInColumn = grouped[status].at(-1);
    const nextPosition = (lastInColumn?.position ?? 0) + 1024;
    const optimistic: BoardTask = {
      id: tempId,
      number: -1,
      projectId,
      sprintId: null,
      title,
      description: null,
      status,
      priority: "MEDIUM",
      type: "FEATURE",
      labels: [],
      authorId,
      assigneeId: null,
      assignee: null,
      estimateHours: null,
      dueDate: null,
      position: nextPosition,
      branchName: null,
      prUrl: null,
      prNumber: null,
      prStatus: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      _count: { comments: 0 },
    };
    setTasks((prev) => [...prev, optimistic]);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, status, title, authorId }),
      });
      if (!res.ok) throw new Error("create failed");
      const real = (await res.json()) as BoardTask;
      setTasks((prev) => prev.map((t) => (t.id === tempId ? real : t)));
    } catch {
      // Rollback + notify.
      setTasks((prev) => prev.filter((t) => t.id !== tempId));
      toast.show({ message: "Couldn't create task. Try again.", kind: "error" });
    }
  }, [projectId, authorId, grouped, toast]);

  function handleDragStart(e: DragStartEvent) {
    setActiveId(e.active.id as string);
  }

  // No `handleDragOver` mid-drag status mutation. Earlier we optimistically
  // moved the active card into the target column AS the user dragged. That
  // looked nice but caused two problems:
  //   1. setTasks during drag triggered re-renders, which @dnd-kit re-measured
  //      — collisions on small / empty droppables (TODO, IN_REVIEW columns
  //      with zero cards) sometimes lost their target rect mid-gesture.
  //   2. The card "teleporting" between columns mid-drag confused users
  //      because the source position changed before they committed.
  // The DragOverlay (floating card following cursor) + the column's
  // `bg-accent-soft` "Drop here" indicator give enough live feedback. The
  // commit happens once in handleDragEnd. Standard kanban pattern (Linear,
  // Trello, Jira all behave this way).

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    setActiveId(null);
    if (!over) return;

    const moved = tasks.find((t) => t.id === active.id);
    if (!moved) return;

    const overData = over.data.current as
      | { type: "task"; task: BoardTask }
      | { type: "column"; status: TaskStatus }
      | undefined;

    let targetStatus: TaskStatus = moved.status;
    let beforeTaskId: string | null = null;
    let afterTaskId: string | null = null;

    if (overData?.type === "column") {
      targetStatus = overData.status;
      // Drop at the bottom of the column.
      const column = tasks
        .filter((t) => t.status === targetStatus && t.id !== moved.id)
        .sort((a, b) => a.position - b.position);
      beforeTaskId = column.at(-1)?.id ?? null;
      afterTaskId = null;
    } else if (overData?.type === "task") {
      targetStatus = overData.task.status;
      const column = tasks
        .filter((t) => t.status === targetStatus && t.id !== moved.id)
        .sort((a, b) => a.position - b.position);
      const idx = column.findIndex((t) => t.id === overData.task.id);
      // Drop above the over-task.
      beforeTaskId = idx > 0 ? column[idx - 1].id : null;
      afterTaskId = column[idx]?.id ?? null;
    }

    // Optimistic rearrange.
    const before = tasks.find((t) => t.id === beforeTaskId);
    const after = tasks.find((t) => t.id === afterTaskId);
    let newPos: number;
    if (before && after) newPos = (before.position + after.position) / 2;
    else if (before) newPos = before.position + 1024;
    else if (after) newPos = after.position - 1024;
    else newPos = 1024;

    const previousState = tasks;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === moved.id
          ? { ...t, status: targetStatus, position: newPos }
          : t,
      ),
    );

    // Persist.
    try {
      const res = await fetch(`/api/tasks/${moved.id}/move`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus, beforeTaskId, afterTaskId }),
      });
      if (!res.ok) throw new Error("move failed");
    } catch {
      // Rollback + surface to user.
      setTasks(previousState);
      toast.show({ message: "Couldn't move task. Reverted.", kind: "error" });
    }

    // Notify any open panel that this task may have changed externally.
    window.dispatchEvent(
      new CustomEvent("devtrack:task-updated", { detail: { taskId: moved.id } }),
    );
  }

  const panelOpen = selectedTaskId !== null;

  // ── Keyboard navigation ────────────────────────────────────────────────
  // j/k: move focus within the active column. h/l: switch columns.
  // n: open inline AddTask in active column. Enter: open panel for focused card.

  // Suspended while modal/palette is open OR while user is typing in an input.
  const navEnabled = !surfaceOpen;

  const moveFocus = useCallback(
    (delta: number) => {
      const col = grouped[activeColumn];
      if (col.length === 0) return;
      const currentIdx = col.findIndex((t) => t.id === focusedTaskId);
      const nextIdx =
        currentIdx === -1
          ? delta > 0 ? 0 : col.length - 1
          : (currentIdx + delta + col.length) % col.length;
      setFocusedTaskId(col[nextIdx].id);
    },
    [grouped, activeColumn, focusedTaskId],
  );

  const switchColumn = useCallback(
    (delta: number) => {
      const idx = STATUS_ORDER.indexOf(activeColumn);
      const nextIdx = Math.max(0, Math.min(STATUS_ORDER.length - 1, idx + delta));
      const nextStatus = STATUS_ORDER[nextIdx];
      setActiveColumn(nextStatus);
      const firstInCol = grouped[nextStatus][0];
      setFocusedTaskId(firstInCol?.id ?? null);
    },
    [activeColumn, grouped],
  );

  // When a focused task is found, sync activeColumn so further j/k stays in place.
  useEffect(() => {
    if (!focusedTaskId) return;
    const t = tasks.find((x) => x.id === focusedTaskId);
    if (t && t.status !== activeColumn) setActiveColumn(t.status);
  }, [focusedTaskId, tasks, activeColumn]);

  useGlobalHotkey("j", () => moveFocus(1), { enabled: navEnabled });
  useGlobalHotkey("k", () => moveFocus(-1), { enabled: navEnabled });
  useGlobalHotkey("h", () => switchColumn(-1), { enabled: navEnabled });
  useGlobalHotkey("l", () => switchColumn(1), { enabled: navEnabled });

  useGlobalHotkey(
    "Enter",
    () => {
      if (!focusedTaskId) return;
      const t = tasks.find((x) => x.id === focusedTaskId);
      if (t) void handleOpenTask(t);
    },
    { enabled: navEnabled && !panelOpen },
  );

  useGlobalHotkey(
    "n",
    () => {
      // Dispatch a column-targeted event the AddTaskInline picks up.
      window.dispatchEvent(
        new CustomEvent("devtrack:open-add-task", {
          detail: { status: activeColumn },
        }),
      );
    },
    { enabled: navEnabled },
  );

  // 'c' opens the panel and focuses comment composer (panel handles the focus).
  useGlobalHotkey(
    "c",
    () => {
      if (!focusedTaskId) return;
      const t = tasks.find((x) => x.id === focusedTaskId);
      if (!t) return;
      void handleOpenTask(t).then(() => {
        // Defer past React's render so the composer's listener is attached.
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("devtrack:focus-comment"));
        });
      });
    },
    { enabled: navEnabled },
  );

  // 'e' opens the panel and triggers title edit.
  useGlobalHotkey(
    "e",
    () => {
      if (!focusedTaskId) return;
      const t = tasks.find((x) => x.id === focusedTaskId);
      if (!t) return;
      void handleOpenTask(t).then(() => {
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("devtrack:edit-title"));
        });
      });
    },
    { enabled: navEnabled },
  );

  // 'f' opens the FilterBar's add-filter menu via a window event so the
  // FilterBar component owns its open/closed state.
  useGlobalHotkey(
    "f",
    () => {
      window.dispatchEvent(new CustomEvent("devtrack:open-filter"));
    },
    { enabled: navEnabled },
  );

  // Esc clears focus when nothing is open.
  useGlobalHotkey(
    "Escape",
    () => {
      if (panelOpen) {
        handleClosePanel();
      } else if (focusedTaskId) {
        setFocusedTaskId(null);
      }
    },
    { enabled: navEnabled },
  );

  return (
    <div className="flex h-full flex-1 overflow-hidden">
      {/* Board column area. On md+ the panel docks side-by-side and shrinks
          the board's max-width; on smaller screens the panel is a full
          overlay so the board stays full-width. */}
      <div
        className={cn(
          "flex flex-1 flex-col overflow-hidden transition-[max-width] duration-200 ease-out-quart max-w-full",
          panelOpen && "md:max-w-[calc(100%-32rem)] lg:max-w-[calc(100%-36rem)]",
        )}
      >
        <FilterBar
          filter={filter}
          onChange={updateFilter}
          team={team}
          availableLabels={availableLabels}
          totalCount={tasks.length}
          matchedCount={filteredTasks.length}
          currentUserId={authorId}
        />

        {/* Explicit `id` keeps @dnd-kit's auto-generated aria-describedby
            stable between server and client renders. Without this the
            library's internal counter resets out of sync, causing a
            hydration mismatch on every TaskCard's aria-describedby attr. */}
        <DndContext
          id="board-dnd"
          sensors={sensors}
          collisionDetection={collisionDetection}
          // Slightly more aggressive autoScroll — cursor within 15% of edge
          // triggers scroll, vs default 20%. Important when the panel is open
          // and the board area is squeezed: dragging from Backlog (left) to
          // an off-screen Review/Done column needs the board to scroll
          // horizontally as the cursor approaches the right edge.
          autoScroll={{ threshold: { x: 0.15, y: 0.15 } }}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          {/* Status tabs — visible only when the full board doesn't fit (<lg). */}
          <StatusTabs
            grouped={grouped}
            active={activeColumn}
            onSelect={(s) => {
              setActiveColumn(s);
              setFocusedTaskId(null);
            }}
          />

          <div className="flex-1 overflow-x-auto overflow-y-hidden">
            <div className="flex h-full gap-4 px-3 py-4 sm:px-4">
              {STATUS_ORDER.map((status) => (
                <Column
                  key={status}
                  status={status}
                  tasks={grouped[status]}
                  projectKey={projectKey}
                  focusedTaskId={focusedTaskId}
                  isActiveColumn={status === activeColumn}
                  // Hide non-active columns below md (true mobile only).
                  // From md+ all columns render; horizontal scroll handles
                  // overflow when the board area is squeezed (e.g. panel open).
                  className={cn(
                    status !== activeColumn && "hidden md:flex",
                  )}
                  onOpenTask={handleOpenTask}
                  onCreateTask={handleCreateTask}
                  onColumnFocus={() => setActiveColumn(status)}
                />
              ))}
            </div>
          </div>

          <DragOverlay
            dropAnimation={{
              duration: 150,
              easing: "cubic-bezier(0.25, 1, 0.5, 1)",
            }}
          >
            {activeTask ? (
              <TaskCard
                task={activeTask}
                projectKey={projectKey}
                onOpen={() => {}}
                isDragOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Side panel */}
      {panelOpen && (
        <TaskPanel
          loading={panelLoading}
          task={panelData}
          projectKey={projectKey}
          team={team}
          authorId={authorId}
          onClose={handleClosePanel}
          onTaskUpdated={(updated) => {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === updated.id
                  ? {
                      ...t,
                      title: updated.title,
                      description: updated.description,
                      priority: updated.priority,
                      type: updated.type,
                      labels: updated.labels,
                      assigneeId: updated.assigneeId,
                      assignee: updated.assignee,
                      estimateHours: updated.estimateHours,
                      branchName: updated.branchName,
                    }
                  : t,
              ),
            );
            setPanelData(updated);
          }}
        />
      )}
    </div>
  );
}

// ── Status tabs (mobile / tablet) ───────────────────────────────────────
// Renders only below `lg`, where the full 5-column board doesn't fit.
// Single visible column at a time; tap a tab to switch.

const tabDot: Record<TaskStatus, string> = {
  BACKLOG: "bg-status-backlog",
  TODO: "bg-status-todo",
  IN_PROGRESS: "bg-status-progress",
  REVIEW: "bg-status-review",
  DONE: "bg-status-done",
};

function StatusTabs({
  grouped,
  active,
  onSelect,
}: {
  grouped: Record<TaskStatus, BoardTask[]>;
  active: TaskStatus;
  onSelect: (status: TaskStatus) => void;
}) {
  return (
    <nav
      role="tablist"
      aria-label="Task status"
      className="flex gap-1 overflow-x-auto border-b border-border-soft px-3 py-2 md:hidden"
    >
      {STATUS_ORDER.map((status) => {
        const isActive = status === active;
        return (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(status)}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded px-2.5 text-xs transition-colors duration-120 ease-out-quart",
              isActive
                ? "bg-surface-2 font-medium text-text"
                : "text-text-muted hover:bg-surface-2/60",
            )}
          >
            <span
              aria-hidden
              className={cn("h-1.5 w-1.5 rounded-full", tabDot[status])}
            />
            <span>{STATUS_LABEL[status]}</span>
            <span className="text-2xs text-text-faint nums">
              {grouped[status].length}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
