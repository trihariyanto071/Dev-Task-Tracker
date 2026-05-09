// Column = droppable container with sortable list of TaskCards.
// Header sticky inside the scroll area, scrollable internal list.
// Empty state is quiet — 60% opacity placeholder, no illustrations.

"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { cn } from "@/lib/utils";
import { TaskCard } from "./task-card";
import { AddTaskInline } from "./add-task-inline";
import { STATUS_LABEL } from "@/lib/types";
import type { TaskStatus, BoardTask } from "@/lib/types";

const dotByStatus: Record<TaskStatus, string> = {
  BACKLOG: "bg-status-backlog",
  TODO: "bg-status-todo",
  IN_PROGRESS: "bg-status-progress",
  REVIEW: "bg-status-review",
  DONE: "bg-status-done",
};

export function Column({
  status,
  tasks,
  projectKey,
  focusedTaskId,
  isActiveColumn,
  className,
  onOpenTask,
  onCreateTask,
  onColumnFocus,
}: {
  status: TaskStatus;
  tasks: BoardTask[];
  projectKey: string;
  focusedTaskId: string | null;
  isActiveColumn: boolean;
  className?: string;
  onOpenTask: (task: BoardTask) => void;
  onCreateTask: (status: TaskStatus, title: string) => Promise<void>;
  /** Called when the user explicitly puts focus on this column (clicking
   *  the header or AddTask area). Hover no longer triggers this — earlier
   *  it did, which silently re-routed the `n` keystroke based on mouse
   *  position. Keyboard h/l + explicit click are now the only paths. */
  onColumnFocus: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { type: "column", status },
  });

  return (
    <section
      // True mobile (<md): full-width single visible column with status tabs.
      // Tablet/desktop (md+): all columns side-by-side with horizontal scroll.
      // Was previously gated at lg, but that meant viewports < 1024px (or any
      // panel-open scenario at common laptop sizes) only rendered the active
      // column — making cross-column drag impossible because the target
      // column wasn't in the DOM.
      className={cn("flex w-full shrink-0 flex-col md:w-64 lg:w-72", className)}
      aria-label={STATUS_LABEL[status]}
    >
      {/* Column header — clickable button to make this the active column
          (which the `n` keystroke targets and j/k navigates within). Replaces
          the previous onMouseEnter coupling so mode switches require explicit
          intent, not mouse position. */}
      <header className="mb-2 flex items-center justify-between px-1">
        <button
          type="button"
          onClick={onColumnFocus}
          className="flex items-center gap-2 rounded -ml-0.5 px-0.5 py-0.5 transition-colors duration-120 ease-out-quart hover:bg-surface-2/60"
          title={`Make ${STATUS_LABEL[status]} the active column`}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", dotByStatus[status])} />
          <h2
            className={cn(
              "text-xs font-semibold transition-colors duration-120 ease-out-quart",
              isActiveColumn ? "text-text" : "text-text-muted",
            )}
          >
            {STATUS_LABEL[status]}
          </h2>
          <span className="text-2xs font-medium text-text-faint nums">
            {tasks.length}
          </span>
        </button>
      </header>

      {/* Drop zone + sortable list. min-h ensures empty columns expose a
          generous drop target, not just the height of the small placeholder.
          Without this, dragging onto an empty column required pixel-perfect
          aim near the placeholder rect — drops felt unreliable. */}
      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 rounded-md transition-colors duration-120 ease-out-quart",
          "min-h-[10rem]",
          isOver && "bg-accent-soft ring-1 ring-accent-ring/30",
        )}
      >
        <SortableContext
          items={tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className="space-y-1.5 p-1">
            {tasks.map((task) => (
              <li key={task.id}>
                <TaskCard
                  task={task}
                  projectKey={projectKey}
                  onOpen={onOpenTask}
                  focused={task.id === focusedTaskId}
                />
              </li>
            ))}
          </ul>
        </SortableContext>

        {tasks.length === 0 && (
          <div
            className={cn(
              "mx-1 mt-1 flex h-28 items-center justify-center rounded border border-dashed text-2xs",
              isOver
                ? "border-accent-ring/50 text-text-muted"
                : "border-border-soft text-text-faint",
            )}
          >
            {isOver ? "Drop here" : "No tasks"}
          </div>
        )}

        <div className="px-1 pb-1">
          <AddTaskInline
            status={status}
            onCreate={(title) => onCreateTask(status, title)}
          />
        </div>
      </div>
    </section>
  );
}
