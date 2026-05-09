// Task card. Compact: tag chip · title · footer (ID, priority dot, assignee, comments).
// Hover lifts via shadow + 1px translate. Drag amplifies.

"use client";

import { useEffect, useRef } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageSquare, GitPullRequest } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { TypeTag } from "@/components/ui/pill";
import { taskCode, TYPE_LABEL } from "@/lib/types";
import type { BoardTask, Priority } from "@/lib/types";

// Priority indicator for cards: visible only when meaningful.
// LOW/MEDIUM are silent (MEDIUM is the default, so any signal is noise).
// HIGH = 8px amber dot. URGENT = 8px red dot with a hairline ring around it
// to break tie with HIGH at small sizes.
function CardPriority({ priority }: { priority: Priority }) {
  if (priority === "LOW" || priority === "MEDIUM") return null;

  if (priority === "URGENT") {
    return (
      <span
        title="Urgent"
        aria-label="Urgent priority"
        className="inline-flex h-2.5 w-2.5 items-center justify-center rounded-full ring-1 ring-priority-urgent/40"
      >
        <span className="h-2 w-2 rounded-full bg-priority-urgent" />
      </span>
    );
  }

  return (
    <span
      title="High"
      aria-label="High priority"
      className="inline-block h-2 w-2 rounded-full bg-priority-high"
    />
  );
}

export function TaskCard({
  task,
  projectKey,
  onOpen,
  isDragOverlay,
  focused = false,
}: {
  task: BoardTask;
  projectKey: string;
  onOpen: (task: BoardTask) => void;
  isDragOverlay?: boolean;
  focused?: boolean;
}) {
  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", task },
    disabled: isDragOverlay,
  });

  const articleRef = useRef<HTMLElement | null>(null);

  // When this card becomes keyboard-focused, scroll it into view smoothly.
  useEffect(() => {
    if (focused && articleRef.current) {
      articleRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [focused]);

  const style = isDragOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  return (
    <article
      ref={(el) => {
        setNodeRef(el);
        articleRef.current = el;
      }}
      style={style}
      {...attributes}
      {...listeners}
      onClick={(e) => {
        // Ignore click if it followed a drag.
        if (isDragging) return;
        onOpen(task);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(task);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${taskCode(projectKey, task.number)}: ${task.title}`}
      aria-current={focused ? "true" : undefined}
      className={cn(
        "group cursor-grab select-none rounded-md border bg-surface px-3 py-2.5",
        "transition-[transform,box-shadow,background,border-color] duration-120 ease-out-quart",
        "hover:-translate-y-px hover:bg-surface-2 hover:shadow-ambient",
        "active:cursor-grabbing",
        // Tier 1 focus: solid accent-ring border + surface-2 bg.
        // Differentiates from hover (same bg, plain border) by the border
        // colour alone. The earlier `ring-1 ring-accent-ring/40` halo was
        // over-decorated and shared an aesthetic with three other states
        // — distill removed it.
        focused
          ? "border-accent-ring bg-surface-2"
          : "border-border",
        isDragging && "opacity-30",
        isDragOverlay && "rotate-1 scale-[1.02] shadow-drag border-border",
      )}
    >
      {/* Type chip */}
      <div className="mb-1.5 flex items-center gap-2">
        <TypeTag type={task.type} label={TYPE_LABEL[task.type]} />
        {task.labels.length > 0 && (
          <span className="text-2xs text-text-faint">
            · {task.labels.slice(0, 2).join(", ")}
            {task.labels.length > 2 && ` +${task.labels.length - 2}`}
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-text">
        {task.title}
      </h3>

      {/* Footer */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-2xs font-medium text-text-faint nums">
          {taskCode(projectKey, task.number)}
        </span>
        <div className="flex items-center gap-2">
          <CardPriority priority={task.priority} />
          {task._count.comments > 0 && (
            <span className="inline-flex items-center gap-0.5 text-2xs text-text-faint nums">
              <MessageSquare size={11} strokeWidth={1.75} />
              {task._count.comments}
            </span>
          )}
          {task.prNumber && (
            <span className="inline-flex items-center gap-0.5 text-2xs text-text-faint nums">
              <GitPullRequest size={11} strokeWidth={1.75} />
              {task.prNumber}
            </span>
          )}
          {task.assignee ? (
            <Avatar
              size="xs"
              initials={task.assignee.initials}
              hue={task.assignee.hue}
              title={task.assignee.name}
            />
          ) : (
            <span
              className="h-5 w-5 rounded-full border border-dashed border-border-soft"
              aria-label="unassigned"
              title="Unassigned"
            />
          )}
        </div>
      </div>
    </article>
  );
}
