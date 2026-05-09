// Two-pane planning view. Backlog (sprintId=null) left, Active Sprint right.
// Drag a card across panes to commit/uncommit it to the active sprint. Within
// the sprint, tasks are grouped by status. Click a card to open it on /board.

"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { TaskCard } from "@/components/board/task-card";
import { CapacityBar } from "./capacity-bar";
import { useToast } from "@/components/ui/toast";
import { taskCode, STATUS_LABEL, STATUS_ORDER } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { TaskStatus, BoardTask } from "@/lib/types";

type Capacity = {
  committedHours: number;
  targetHours: number;
  weekdaysInSprint: number;
  teamSize: number;
  committedCount: number;
};

export function SprintsClient({
  initialBacklog,
  initialSprintTasks,
  activeSprint,
  projectKey,
  capacityTargetHours,
}: {
  initialBacklog: BoardTask[];
  initialSprintTasks: BoardTask[];
  activeSprint: { id: string; name: string; daysLeft: number } | null;
  projectKey: string;
  capacityTargetHours: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [backlog, setBacklog] = useState<BoardTask[]>(initialBacklog);
  const [sprintTasks, setSprintTasks] = useState<BoardTask[]>(initialSprintTasks);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Group sprint tasks by status for visual rhythm in the right pane.
  const groupedSprintTasks = useMemo(() => {
    const map: Record<TaskStatus, BoardTask[]> = {
      BACKLOG: [],
      TODO: [],
      IN_PROGRESS: [],
      REVIEW: [],
      DONE: [],
    };
    for (const t of sprintTasks) map[t.status].push(t);
    for (const k of STATUS_ORDER) map[k].sort((a, b) => a.position - b.position);
    return map;
  }, [sprintTasks]);

  // Live capacity (recomputes from local state, not server snapshot).
  const liveCapacity: Capacity = useMemo(() => {
    const committedHours = sprintTasks.reduce(
      (s, t) => s + (t.estimateHours ?? 0),
      0,
    );
    return {
      committedHours,
      targetHours: 0, // filled by parent via prop
      weekdaysInSprint: 0,
      teamSize: 0,
      committedCount: sprintTasks.length,
    };
  }, [sprintTasks]);

  const allTasks = useMemo(
    () => [...backlog, ...sprintTasks],
    [backlog, sprintTasks],
  );
  const activeTask = activeId ? allTasks.find((t) => t.id === activeId) : null;

  const handleOpenTask = useCallback(
    (task: BoardTask) => {
      router.push(
        `/p/${projectKey}/board?task=${taskCode(projectKey, task.number)}` as never,
      );
    },
    [router, projectKey],
  );

  function handleDragStart(e: DragStartEvent) {
    setActiveId(e.active.id as string);
  }

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    setActiveId(null);
    if (!over || !activeSprint) return;

    const activeData = active.data.current as
      | { type: "task"; task: BoardTask }
      | undefined;
    if (!activeData || activeData.type !== "task") return;

    const moved = activeData.task;
    const overData = over.data.current as
      | { type: "task"; task: BoardTask }
      | { type: "pane"; pane: "backlog" | "sprint" }
      | { type: "status"; status: TaskStatus }
      | undefined;

    // Decide target: which pane (and optional status when dropping into sprint).
    let targetPane: "backlog" | "sprint";
    let targetStatus: TaskStatus | null = null;

    if (overData?.type === "pane") {
      targetPane = overData.pane;
    } else if (overData?.type === "status") {
      targetPane = "sprint";
      targetStatus = overData.status;
    } else if (overData?.type === "task") {
      const overTask = overData.task;
      targetPane = overTask.sprintId === null ? "backlog" : "sprint";
      if (targetPane === "sprint") targetStatus = overTask.status;
    } else {
      return;
    }

    const wasInBacklog = moved.sprintId === null;
    const willBeInBacklog = targetPane === "backlog";

    // Optimistic update.
    const previous = { backlog, sprintTasks };
    const newSprintId = willBeInBacklog ? null : activeSprint.id;
    const newStatus = targetStatus ?? moved.status;
    const updated: BoardTask = {
      ...moved,
      sprintId: newSprintId,
      status: newStatus,
    };

    if (wasInBacklog && !willBeInBacklog) {
      // Backlog → Sprint
      setBacklog((prev) => prev.filter((t) => t.id !== moved.id));
      setSprintTasks((prev) => [...prev, updated]);
    } else if (!wasInBacklog && willBeInBacklog) {
      // Sprint → Backlog
      setSprintTasks((prev) => prev.filter((t) => t.id !== moved.id));
      setBacklog((prev) => [...prev, updated]);
    } else if (!wasInBacklog && !willBeInBacklog && targetStatus && targetStatus !== moved.status) {
      // Within Sprint: status change
      setSprintTasks((prev) =>
        prev.map((t) => (t.id === moved.id ? { ...t, status: targetStatus! } : t)),
      );
    } else {
      // Same pane, same group — ignore (reorder not handled in this MVP).
      return;
    }

    // Persist.
    try {
      const body: Record<string, unknown> = { sprintId: newSprintId };
      if (targetStatus && targetStatus !== moved.status) {
        // Status change goes through dedicated move endpoint to also log a
        // STATUS_CHANGED event for the activity feed.
        await fetch(`/api/tasks/${moved.id}/move`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: targetStatus,
            beforeTaskId: null,
            afterTaskId: null,
          }),
        });
      }
      const res = await fetch(`/api/tasks/${moved.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("update failed");
    } catch {
      setBacklog(previous.backlog);
      setSprintTasks(previous.sprintTasks);
      toast.show({ message: "Couldn't move task. Reverted.", kind: "error" });
    }
  }

  return (
    <div className="px-8 py-10">
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-text">Sprints</h1>
      </header>

      {/* Stable `id` so @dnd-kit's aria-describedby IDs match between
          server and client renders. See note in board-client.tsx. */}
      <DndContext
        id="sprints-dnd"
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-6">
          <BacklogPane tasks={backlog} projectKey={projectKey} onOpenTask={handleOpenTask} />
          <SprintPane
            tasks={sprintTasks}
            grouped={groupedSprintTasks}
            activeSprint={activeSprint}
            committedHours={liveCapacity.committedHours}
            committedCount={liveCapacity.committedCount}
            capacityTargetHours={capacityTargetHours}
            projectKey={projectKey}
            onOpenTask={handleOpenTask}
          />
        </div>

        <DragOverlay
          dropAnimation={{ duration: 150, easing: "cubic-bezier(0.25, 1, 0.5, 1)" }}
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
  );
}

// ── Backlog pane ─────────────────────────────────────────────────────────

function BacklogPane({
  tasks,
  projectKey,
  onOpenTask,
}: {
  tasks: BoardTask[];
  projectKey: string;
  onOpenTask: (t: BoardTask) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "pane:backlog",
    data: { type: "pane", pane: "backlog" },
  });

  return (
    <section className="w-[40%] min-w-[280px]">
      <header className="mb-3 flex items-baseline gap-2">
        <h2 className="text-sm font-semibold text-text">Backlog</h2>
        <span className="text-2xs text-text-faint nums">
          {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
        </span>
      </header>

      <div
        ref={setNodeRef}
        className={cn(
          "min-h-[40vh] rounded-md border border-border-soft p-2 transition-colors duration-120 ease-out-quart",
          isOver && "border-accent-ring bg-accent-soft",
        )}
      >
        {tasks.length === 0 ? (
          <p className="px-2 py-12 text-center text-2xs text-text-faint">
            Backlog empty. Press ⌘⇧N to capture.
          </p>
        ) : (
          <SortableContext
            items={tasks.map((t) => t.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul className="space-y-1.5">
              {tasks.map((task) => (
                <li key={task.id}>
                  <TaskCard task={task} projectKey={projectKey} onOpen={onOpenTask} />
                </li>
              ))}
            </ul>
          </SortableContext>
        )}
      </div>
    </section>
  );
}

// ── Sprint pane ──────────────────────────────────────────────────────────

function SprintPane({
  tasks,
  grouped,
  activeSprint,
  committedHours,
  committedCount,
  capacityTargetHours,
  projectKey,
  onOpenTask,
}: {
  tasks: BoardTask[];
  grouped: Record<TaskStatus, BoardTask[]>;
  activeSprint: { id: string; name: string; daysLeft: number } | null;
  committedHours: number;
  committedCount: number;
  capacityTargetHours: number;
  projectKey: string;
  onOpenTask: (t: BoardTask) => void;
}) {
  if (!activeSprint) {
    return (
      <section className="flex-1 min-w-[360px]">
        <header className="mb-3">
          <h2 className="text-sm font-semibold text-text">No active sprint</h2>
        </header>
        <div className="rounded-md border border-dashed border-border-soft px-4 py-12 text-center text-2xs text-text-faint">
          Mark a sprint active in the database to enable planning.
        </div>
      </section>
    );
  }

  return (
    <section className="flex-1 min-w-[360px]">
      <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-sm font-semibold text-text">{activeSprint.name}</h2>
        <span className="text-2xs text-text-faint nums">{activeSprint.daysLeft}d left</span>
      </header>

      <div className="mb-4">
        <CapacityBar
          committedHours={committedHours}
          targetHours={capacityTargetHours}
          committedCount={committedCount}
        />
      </div>

      <SprintDropZone tasks={tasks}>
        {STATUS_ORDER.map((status) => (
          <StatusGroup
            key={status}
            status={status}
            tasks={grouped[status]}
            projectKey={projectKey}
            onOpenTask={onOpenTask}
          />
        ))}
      </SprintDropZone>
    </section>
  );
}

function SprintDropZone({
  tasks,
  children,
}: {
  tasks: BoardTask[];
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "pane:sprint",
    data: { type: "pane", pane: "sprint" },
  });

  return (
    <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
      <div
        ref={setNodeRef}
        className={cn(
          "min-h-[40vh] rounded-md border border-border-soft p-2 transition-colors duration-120 ease-out-quart",
          isOver && "border-accent-ring bg-accent-soft",
        )}
      >
        {tasks.length === 0 ? (
          <p className="px-2 py-12 text-center text-2xs text-text-faint">
            No tasks committed. Drag from Backlog →
          </p>
        ) : (
          <div className="space-y-4">{children}</div>
        )}
      </div>
    </SortableContext>
  );
}

function StatusGroup({
  status,
  tasks,
  projectKey,
  onOpenTask,
}: {
  status: TaskStatus;
  tasks: BoardTask[];
  projectKey: string;
  onOpenTask: (t: BoardTask) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `status:${status}`,
    data: { type: "status", status },
  });

  if (tasks.length === 0) return null;

  return (
    <div ref={setNodeRef} className={cn("rounded transition-colors duration-120 ease-out-quart", isOver && "bg-accent-soft")}>
      <header className="mb-1.5 flex items-center gap-2 px-1">
        <span className={cn("h-1.5 w-1.5 rounded-full", statusDotClass(status))} />
        <span className="text-2xs font-medium text-text-muted">
          {STATUS_LABEL[status]}
        </span>
        <span className="text-2xs text-text-faint nums">{tasks.length}</span>
      </header>
      <ul className="space-y-1.5">
        {tasks.map((task) => (
          <li key={task.id}>
            <TaskCard task={task} projectKey={projectKey} onOpen={onOpenTask} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function statusDotClass(status: TaskStatus): string {
  switch (status) {
    case "BACKLOG": return "bg-status-backlog";
    case "TODO": return "bg-status-todo";
    case "IN_PROGRESS": return "bg-status-progress";
    case "REVIEW": return "bg-status-review";
    case "DONE": return "bg-status-done";
  }
}
