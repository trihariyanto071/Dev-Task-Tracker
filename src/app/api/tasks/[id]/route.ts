// PATCH /api/tasks/[id]  → partial update of a task (title, description, etc.)
// DELETE /api/tasks/[id] → cascade delete (comments, events, review items)

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fanout } from "@/lib/notifications";

const PatchSchema = z.object({
  title: z.string().min(1).max(280).optional(),
  description: z.string().optional().nullable(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  type: z.enum(["BUG", "FEATURE", "CHORE", "REFACTOR"]).optional(),
  assigneeId: z.string().nullable().optional(),
  estimateHours: z.number().int().nullable().optional(),
  dueDate: z.string().datetime().nullable().optional(),
  labels: z.array(z.string()).optional(),
  branchName: z.string().nullable().optional(),
  // Sprint commit/uncommit. null = backlog (no sprint).
  sprintId: z.string().nullable().optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = await req.json();
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const before = await db.task.findUnique({ where: { id } });
  if (!before) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const updated = await db.task.update({
    where: { id },
    data: {
      ...parsed.data,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : parsed.data.dueDate,
    },
    include: {
      assignee: { select: { id: true, name: true, initials: true, hue: true } },
      _count: { select: { comments: true } },
    },
  });

  // Record meaningful events + fan out notifications.
  if (parsed.data.priority && parsed.data.priority !== before.priority) {
    const ev = await db.taskEvent.create({
      data: {
        taskId: id,
        type: "PRIORITY_CHANGED",
        data: { from: before.priority, to: parsed.data.priority },
        actorId: before.authorId,
      },
    });
    await fanout(db, {
      eventId: ev.id,
      eventType: "PRIORITY_CHANGED",
      actorId: ev.actorId,
      taskAuthorId: before.authorId,
      taskAssigneeId: updated.assignee?.id ?? null,
    });
  }
  if ("assigneeId" in parsed.data && parsed.data.assigneeId !== before.assigneeId) {
    const ev = await db.taskEvent.create({
      data: {
        taskId: id,
        type: "ASSIGNED",
        data: { from: before.assigneeId, to: parsed.data.assigneeId },
        actorId: before.authorId,
      },
    });
    await fanout(db, {
      eventId: ev.id,
      eventType: "ASSIGNED",
      actorId: ev.actorId,
      taskAuthorId: before.authorId,
      taskAssigneeId: parsed.data.assigneeId ?? null,
    });
  }

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  await db.task.delete({ where: { id } });
  return new NextResponse(null, { status: 204 });
}
