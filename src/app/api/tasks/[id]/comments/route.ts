// POST /api/tasks/[id]/comments — add comment to a task

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { fanout, parseMentions } from "@/lib/notifications";

const Schema = z.object({
  authorId: z.string(),
  body: z.string().min(1).max(2000),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: taskId } = await ctx.params;
  const data = await req.json();
  const parsed = Schema.safeParse(data);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const comment = await db.comment.create({
    data: { taskId, authorId: parsed.data.authorId, body: parsed.data.body },
    include: { author: { select: { id: true, name: true, initials: true, hue: true } } },
  });

  const event = await db.taskEvent.create({
    data: {
      taskId,
      type: "COMMENT_ADDED",
      data: { commentId: comment.id },
      actorId: parsed.data.authorId,
    },
  });

  // Resolve @mentions against the team and fan out.
  const team = await db.user.findMany({ select: { id: true, name: true } });
  const mentionUserIds = parseMentions(parsed.data.body, team);

  const task = await db.task.findUniqueOrThrow({
    where: { id: taskId },
    select: { authorId: true, assigneeId: true },
  });
  await fanout(db, {
    eventId: event.id,
    eventType: "COMMENT_ADDED",
    actorId: event.actorId,
    taskAuthorId: task.authorId,
    taskAssigneeId: task.assigneeId,
    mentionUserIds,
  });

  return NextResponse.json(comment, { status: 201 });
}
