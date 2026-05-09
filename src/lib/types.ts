import type { Task, User, Comment, TaskEvent, ReviewItem, TaskStatus, Priority, TaskType } from "../../prisma/generated/client/client";

export type { TaskStatus, Priority, TaskType };

// Shape returned to the board view: just enough to render a card.
export type BoardTask = Task & {
  assignee: Pick<User, "id" | "name" | "initials" | "hue"> | null;
  _count: { comments: number };
};

// Shape returned to the detail panel: full task + relations.
export type TaskDetail = Task & {
  author: Pick<User, "id" | "name" | "initials" | "hue">;
  assignee: Pick<User, "id" | "name" | "initials" | "hue"> | null;
  comments: (Comment & { author: Pick<User, "id" | "name" | "initials" | "hue"> })[];
  events: (TaskEvent & { actor: Pick<User, "id" | "name" | "initials" | "hue"> | null })[];
  reviewItems: ReviewItem[];
};

// Status column ordering. The board renders columns in this order, left to right.
export const STATUS_ORDER: TaskStatus[] = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "REVIEW",
  "DONE",
];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  BACKLOG: "Backlog",
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  REVIEW: "In Review",
  DONE: "Done",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};

export const TYPE_LABEL: Record<TaskType, string> = {
  BUG: "Bug",
  FEATURE: "Feature",
  CHORE: "Chore",
  REFACTOR: "Refactor",
};

// "DTR" + 42 → "DTR-42"
export function taskCode(projectKey: string, number: number): string {
  return `${projectKey}-${number}`;
}
