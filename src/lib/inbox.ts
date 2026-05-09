// Inbox-specific types and copy generation. Kept in lib so server-side render
// of the page and client-side polling can both use them.

import type { TaskEvent, User, Project } from "../../prisma/generated/client/client";

export type InboxItem = {
  id: string;
  mention: boolean;
  readAt: Date | null;
  createdAt: Date;
  event: TaskEvent & {
    actor: Pick<User, "id" | "name" | "initials" | "hue"> | null;
    task: {
      id: string;
      number: number;
      title: string;
      project: Pick<Project, "key">;
    };
  };
};

export type InboxFilter = "all" | "unread" | "mentions";

// One-liner sentence per event type, returned as parts:
// [actor, ' '...text..., taskCode, '...rest']
export function inboxCopy(item: InboxItem): {
  actor: string;
  before: string;
  taskCode: string;
  after: string;
} {
  const ev = item.event;
  const actorName = ev.actor?.name ?? "Someone";
  const taskCode = `${ev.task.project.key}-${ev.task.number}`;
  const data = (ev.data ?? {}) as Record<string, unknown>;

  switch (ev.type) {
    case "ASSIGNED":
      return {
        actor: actorName,
        before: " assigned ",
        taskCode,
        after: " to you",
      };

    case "COMMENT_ADDED":
      return {
        actor: actorName,
        before: item.mention ? " mentioned you in " : " commented on ",
        taskCode,
        after: "",
      };

    case "STATUS_CHANGED": {
      const from = humanizeStatus(String(data.from ?? ""));
      const to = humanizeStatus(String(data.to ?? ""));
      return {
        actor: actorName,
        before: " moved ",
        taskCode,
        after: from && to ? ` from ${from} to ${to}` : "",
      };
    }

    case "PRIORITY_CHANGED": {
      const to = humanizePriority(String(data.to ?? ""));
      return {
        actor: actorName,
        before: " changed priority of ",
        taskCode,
        after: to ? ` to ${to}` : "",
      };
    }

    case "PR_LINKED":
      return {
        actor: actorName,
        before: ` linked PR #${String(data.prNumber ?? "")} to `,
        taskCode,
        after: "",
      };

    case "CREATED":
      return {
        actor: actorName,
        before: " created ",
        taskCode,
        after: "",
      };
  }
}

function humanizeStatus(raw: string): string {
  switch (raw) {
    case "BACKLOG": return "Backlog";
    case "TODO": return "To Do";
    case "IN_PROGRESS": return "In Progress";
    case "REVIEW": return "In Review";
    case "DONE": return "Done";
    default: return "";
  }
}

function humanizePriority(raw: string): string {
  if (!raw) return "";
  return raw.charAt(0) + raw.slice(1).toLowerCase();
}

// Day-bucket label for grouping. Returns "Today" | "Yesterday" | "This week" | "Earlier".
// Uses local time, week starts Monday.
export function dayBucket(date: Date): "Today" | "Yesterday" | "This week" | "Earlier" {
  const d = new Date(date);
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  if (d >= startOfToday) return "Today";

  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfToday.getDate() - 1);
  if (d >= startOfYesterday) return "Yesterday";

  // Monday of this week.
  const dayOfWeek = (now.getDay() + 6) % 7; // 0 = Mon
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfToday.getDate() - dayOfWeek);
  if (d >= startOfWeek) return "This week";

  return "Earlier";
}
