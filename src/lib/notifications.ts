// Notification fan-out: when an event is written, generate one Notification row
// per relevant recipient. Excludes the actor (no self-notifications).
//
// Recipients per event type:
//   ASSIGNED         → new assignee (only)
//   COMMENT_ADDED    → task assignee + author + mentioned users
//   STATUS_CHANGED   → task assignee + author
//   PRIORITY_CHANGED → task assignee + author
//   PR_LINKED        → task assignee + author
//   CREATED          → none for now (most creation is self-notification)

import type { PrismaClient, EventType } from "../../prisma/generated/client/client";

type DB = PrismaClient | Parameters<PrismaClient["$transaction"]>[0] extends (cb: (tx: infer T) => unknown) => unknown ? T : never;

export async function fanout(
  db: PrismaClient,
  args: {
    eventId: string;
    eventType: EventType;
    actorId: string | null;
    taskAuthorId: string;
    taskAssigneeId: string | null;
    /** Pre-resolved User IDs of @mentions in the comment body, if any. */
    mentionUserIds?: string[];
  },
): Promise<void> {
  const { eventId, eventType, actorId, taskAuthorId, taskAssigneeId, mentionUserIds = [] } = args;

  // Build (recipientId, isMention) pairs, dedupe by recipientId (mention wins).
  const recipients = new Map<string, boolean>();

  function add(id: string | null, isMention = false) {
    if (!id) return;
    if (id === actorId) return; // skip self
    const prev = recipients.get(id);
    if (prev === undefined) recipients.set(id, isMention);
    else if (isMention) recipients.set(id, true); // upgrade to mention
  }

  switch (eventType) {
    case "ASSIGNED":
      // Assignee already updated on Task by the caller. Notify the new assignee
      // by passing it as `taskAssigneeId`.
      add(taskAssigneeId);
      break;

    case "COMMENT_ADDED":
      add(taskAssigneeId);
      add(taskAuthorId);
      for (const m of mentionUserIds) add(m, true);
      break;

    case "STATUS_CHANGED":
    case "PRIORITY_CHANGED":
    case "PR_LINKED":
      add(taskAssigneeId);
      add(taskAuthorId);
      break;

    case "CREATED":
      // No one to notify (actor is usually the author).
      return;
  }

  if (recipients.size === 0) return;

  await db.notification.createMany({
    data: Array.from(recipients.entries()).map(([recipientId, mention]) => ({
      eventId,
      recipientId,
      mention,
    })),
    skipDuplicates: true,
  });
}

/**
 * Parse @mentions from a comment body, resolve against the team.
 * Matches first-name (case-insensitive). Stops at the first match per token.
 *
 * "Pastikan @sari pegang ya, @budi tolong review" → [sariId, budiId]
 */
export function parseMentions(
  body: string,
  team: { id: string; name: string }[],
): string[] {
  const mentioned = new Set<string>();
  const re = /@(\w+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    const handle = match[1].toLowerCase();
    const user = team.find((u) => u.name.toLowerCase().split(/\s+/)[0] === handle);
    if (user) mentioned.add(user.id);
  }
  return Array.from(mentioned);
}
