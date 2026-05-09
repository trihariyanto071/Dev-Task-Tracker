// GET /api/inbox?recipient=<userId>&filter=<all|unread|mentions>&since=<eventId>
// Returns notifications joined with their underlying TaskEvent, the actor, and
// task code. `since` is used by the polling layer to fetch only new items.

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { Prisma } from "../../../../prisma/generated/client/client";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const recipientId = url.searchParams.get("recipient");
  const filter = (url.searchParams.get("filter") ?? "all") as "all" | "unread" | "mentions";
  const since = url.searchParams.get("since");

  if (!recipientId) {
    return NextResponse.json({ error: "recipient required" }, { status: 400 });
  }

  const where: Prisma.NotificationWhereInput = { recipientId };
  if (filter === "unread") where.readAt = null;
  if (filter === "mentions") where.mention = true;
  if (since) {
    const sinceNotif = await db.notification.findUnique({
      where: { id: since },
      select: { createdAt: true },
    });
    if (sinceNotif) where.createdAt = { gt: sinceNotif.createdAt };
  }

  const items = await db.notification.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      event: {
        include: {
          actor: { select: { id: true, name: true, initials: true, hue: true } },
          task: {
            select: {
              id: true,
              number: true,
              title: true,
              project: { select: { key: true } },
            },
          },
        },
      },
    },
  });

  // Also include unread count (across all filters) for nav badge.
  const unreadCount = await db.notification.count({
    where: { recipientId, readAt: null },
  });

  return NextResponse.json({ items, unreadCount });
}
