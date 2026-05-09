// POST /api/tasks   → create a task in a status column at the bottom.
// Used by the inline "+ Add task" form on each column.

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const CreateSchema = z.object({
  projectId: z.string(),
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "REVIEW", "DONE"]),
  title: z.string().min(1).max(280),
  type: z.enum(["BUG", "FEATURE", "CHORE", "REFACTOR"]).default("FEATURE"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  authorId: z.string(),
  sprintId: z.string().optional(),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  // Position: bottom of the target column.
  const last = await db.task.findFirst({
    where: { projectId: data.projectId, status: data.status },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  // Increment task number atomically. For MVP: take max + 1 (good enough single-writer).
  const maxNumber = await db.task.findFirst({
    where: { projectId: data.projectId },
    orderBy: { number: "desc" },
    select: { number: true },
  });
  const number = (maxNumber?.number ?? 0) + 1;

  const task = await db.task.create({
    data: {
      number,
      projectId: data.projectId,
      sprintId: data.sprintId ?? null,
      title: data.title,
      type: data.type,
      priority: data.priority,
      status: data.status,
      authorId: data.authorId,
      position: (last?.position ?? 0) + 1024,
    },
    include: {
      assignee: { select: { id: true, name: true, initials: true, hue: true } },
      _count: { select: { comments: true } },
    },
  });

  await db.taskEvent.create({
    data: {
      taskId: task.id,
      type: "CREATED",
      data: { status: data.status },
      actorId: data.authorId,
    },
  });

  return NextResponse.json(task, { status: 201 });
}
