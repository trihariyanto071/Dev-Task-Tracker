// Team activity aggregation: per-member completed work and current focus over
// the last 7 days, ACROSS ALL PROJECTS. Anti-surveillance design choices
// baked in here:
//   - sorted alphabetically (no leaderboard)
//   - inactive members included (transparent, not hidden)
//   - no ranking / percentile / variance metrics
//
// Data sources:
//   - completedHours / completedCount / completedByProject → STATUS_CHANGED
//     events (data.to=DONE) within last 7 days, summed by assignee
//   - currentTask → most-recent IN_PROGRESS task per assignee (any project)

import { db } from "@/lib/db";

export type ProjectContribution = {
  projectKey: string;
  projectName: string;
  count: number;
  hours: number;
};

export type TeamMemberActivity = {
  id: string;
  name: string;
  email: string | null;
  initials: string;
  hue: number;
  image: string | null;
  completedCount: number;
  completedHours: number;
  /** Per-project breakdown of completed work this week. Empty if none. */
  completedByProject: ProjectContribution[];
  currentTask: {
    id: string;
    number: number;
    title: string;
    projectKey: string;
  } | null;
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export async function getTeamActivity(): Promise<TeamMemberActivity[]> {
  const sinceDate = new Date(Date.now() - SEVEN_DAYS_MS);

  const [users, doneEvents, inProgressTasks] = await Promise.all([
    db.user.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        initials: true,
        hue: true,
        image: true,
      },
    }),

    // Status-change events landing in DONE within the window. Pull task
    // estimateHours + project for the per-project breakdown.
    db.taskEvent.findMany({
      where: {
        type: "STATUS_CHANGED",
        createdAt: { gte: sinceDate },
      },
      orderBy: { createdAt: "desc" },
      select: {
        data: true,
        task: {
          select: {
            id: true,
            assigneeId: true,
            estimateHours: true,
            project: { select: { key: true, name: true } },
          },
        },
      },
    }),

    // Most-recent in-progress task per assignee, with the project key for
    // the deep-link to /p/<KEY>/board?task=KEY-N.
    db.task.findMany({
      where: { status: "IN_PROGRESS", assigneeId: { not: null } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        number: true,
        title: true,
        assigneeId: true,
        project: { select: { key: true } },
      },
    }),
  ]);

  // Aggregate completed work per user, per project. Dedupe repeated DONE
  // events on the same task (rare but possible: DONE → REVIEW → DONE).
  const completedByUser = new Map<
    string,
    { taskIds: Set<string>; hours: number; projects: Map<string, ProjectContribution> }
  >();

  for (const ev of doneEvents) {
    const data = ev.data as { to?: string } | null;
    if (data?.to !== "DONE") continue;
    const assigneeId = ev.task.assigneeId;
    if (!assigneeId) continue;

    let entry = completedByUser.get(assigneeId);
    if (!entry) {
      entry = { taskIds: new Set(), hours: 0, projects: new Map() };
      completedByUser.set(assigneeId, entry);
    }
    if (entry.taskIds.has(ev.task.id)) continue;
    entry.taskIds.add(ev.task.id);
    const hours = ev.task.estimateHours ?? 0;
    entry.hours += hours;

    const projKey = ev.task.project.key;
    const existing = entry.projects.get(projKey);
    if (existing) {
      existing.count += 1;
      existing.hours += hours;
    } else {
      entry.projects.set(projKey, {
        projectKey: projKey,
        projectName: ev.task.project.name,
        count: 1,
        hours,
      });
    }
  }

  // First in-progress per user wins (sorted desc by updatedAt above).
  const currentByUser = new Map<string, TeamMemberActivity["currentTask"]>();
  for (const t of inProgressTasks) {
    if (!t.assigneeId || currentByUser.has(t.assigneeId)) continue;
    currentByUser.set(t.assigneeId, {
      id: t.id,
      number: t.number,
      title: t.title,
      projectKey: t.project.key,
    });
  }

  return users.map((u) => {
    const entry = completedByUser.get(u.id);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      initials: u.initials,
      hue: u.hue,
      image: u.image,
      completedCount: entry?.taskIds.size ?? 0,
      completedHours: entry?.hours ?? 0,
      completedByProject: entry
        ? Array.from(entry.projects.values()).sort((a, b) => b.hours - a.hours)
        : [],
      currentTask: currentByUser.get(u.id) ?? null,
    };
  });
}
