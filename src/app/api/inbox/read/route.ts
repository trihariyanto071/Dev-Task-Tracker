// POST /api/inbox/read — mark a batch of notifications as read.
// Body: { ids: string[], recipientId: string }
// recipientId scopes the update so users can't mark each other's read.

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const Schema = z.object({
  ids: z.array(z.string()).min(1).max(200),
  recipientId: z.string(),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { ids, recipientId } = parsed.data;
  const result = await db.notification.updateMany({
    where: { id: { in: ids }, recipientId, readAt: null },
    data: { readAt: new Date() },
  });

  return NextResponse.json({ updated: result.count });
}
