// Server-only data fetching for the board.
// Kept thin: the API routes do the same thing for client mutations.

import { db } from "@/lib/db";
import type { BoardTask, TaskDetail } from "@/lib/types";

export async function getActiveProject() {
  // For MVP: single project. Take the first one.
  return db.project.findFirst({
    include: {
      sprints: { where: { isActive: true }, take: 1 },
    },
  });
}

export async function getBoardTasks(projectId: string): Promise<BoardTask[]> {
  return db.task.findMany({
    where: { projectId },
    orderBy: [{ status: "asc" }, { position: "asc" }],
    include: {
      assignee: { select: { id: true, name: true, initials: true, hue: true } },
      _count: { select: { comments: true } },
    },
  });
}

export async function getTaskDetail(
  projectKey: string,
  number: number,
): Promise<TaskDetail | null> {
  const project = await db.project.findUnique({ where: { key: projectKey } });
  if (!project) return null;

  return db.task.findUnique({
    where: { projectId_number: { projectId: project.id, number } },
    include: {
      author: { select: { id: true, name: true, initials: true, hue: true } },
      assignee: { select: { id: true, name: true, initials: true, hue: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, name: true, initials: true, hue: true } } },
      },
      events: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { actor: { select: { id: true, name: true, initials: true, hue: true } } },
      },
      reviewItems: { orderBy: { position: "asc" } },
    },
  });
}

export async function getTeam() {
  return db.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, initials: true, hue: true },
  });
}
