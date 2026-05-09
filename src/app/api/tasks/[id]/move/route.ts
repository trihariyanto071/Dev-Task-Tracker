// PATCH /api/tasks/[id]/move
// Drag-drop endpoint. Body: { status, beforeTaskId?, afterTaskId? }
// Computes the new fractional position from the neighbours.
// Last-write-wins per the brief (no optimistic locking).

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fanout } from "@/lib/notifications";

const MoveSchema = z.object({
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "REVIEW", "DONE"]),
  beforeTaskId: z.string().nullable().optional(), // task immediately above the drop slot
  afterTaskId: z.string().nullable().optional(),  // task immediately below the drop slot
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const body = await req.json();
  const parsed = MoveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const task = await db.task.findUnique({ where: { id } });
  if (!task) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const { status, beforeTaskId, afterTaskId } = parsed.data;

  // Resolve neighbour positions. Either may be missing (drop at top/bottom of column).
  let beforePos: number | null = null;
  let afterPos: number | null = null;

  if (beforeTaskId) {
    const b = await db.task.findUnique({ where: { id: beforeTaskId }, select: { position: true } });
    beforePos = b?.position ?? null;
  }
  if (afterTaskId) {
    const a = await db.task.findUnique({ where: { id: afterTaskId }, select: { position: true } });
    afterPos = a?.position ?? null;
  }

  let newPosition: number;
  if (beforePos !== null && afterPos !== null) {
    newPosition = (beforePos + afterPos) / 2;
  } else if (beforePos !== null) {
    newPosition = beforePos + 1024;
  } else if (afterPos !== null) {
    newPosition = afterPos - 1024;
  } else {
    // Empty column.
    newPosition = 1024;
  }

  // Detect tight gap and rebalance if needed (positions converging on infinity).
  const TIGHT_GAP = 0.0001;
  const needsRebalance =
    beforePos !== null && afterPos !== null && Math.abs(afterPos - beforePos) < TIGHT_GAP;

  const updated = await db.task.update({
    where: { id },
    data: { status, position: newPosition },
    include: {
      assignee: { select: { id: true, name: true, initials: true, hue: true } },
      _count: { select: { comments: true } },
    },
  });

  // Status changed → record event + fan out notifications.
  if (status !== task.status) {
    const event = await db.taskEvent.create({
      data: {
        taskId: id,
        type: "STATUS_CHANGED",
        data: { from: task.status, to: status },
        actorId: task.authorId, // single-user MVP: actor = current user (best effort)
      },
    });
    await fanout(db, {
      eventId: event.id,
      eventType: "STATUS_CHANGED",
      actorId: event.actorId,
      taskAuthorId: task.authorId,
      taskAssigneeId: updated.assignee?.id ?? null,
    });
  }

  // Rare: rebalance the column if positions are too tight.
  if (needsRebalance) {
    const all = await db.task.findMany({
      where: { projectId: task.projectId, status },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    await Promise.all(
      all.map((t, i) =>
        db.task.update({ where: { id: t.id }, data: { position: (i + 1) * 1024 } }),
      ),
    );
  }

  return NextResponse.json(updated);
}
