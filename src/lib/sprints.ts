// Sprint planning data: backlog (uncommitted) + active sprint tasks + capacity.
// All metrics computed server-side once per page load; the client owns
// optimistic state during drag.
//
// Two entry points:
//   - getSprintsData(projectId)   — per-project planning view (drill-in)
//   - getAllProjectsSprints()     — cross-project overview (global /sprints)

import { db } from "@/lib/db";
import type { BoardTask } from "@/lib/types";

const PRODUCTIVE_HOURS_PER_DAY = 4;

export type SprintsData = {
  project: { id: string; name: string; key: string };
  activeSprint: {
    id: string;
    name: string;
    startsAt: Date;
    endsAt: Date;
    daysLeft: number;
  } | null;
  backlog: BoardTask[];
  sprintTasks: BoardTask[];
  capacity: {
    committedHours: number;
    targetHours: number;
    weekdaysInSprint: number;
    teamSize: number;
    committedCount: number;
  };
};

/** Per-project planning data. `projectId` required — caller resolves it from URL. */
export async function getSprintsData(projectId: string): Promise<SprintsData | null> {
  const project = await db.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, key: true },
  });
  if (!project) return null;

  const [activeSprint, teamCount] = await Promise.all([
    db.sprint.findFirst({
      where: { projectId: project.id, isActive: true },
    }),
    db.user.count(),
  ]);

  const allTasks = await db.task.findMany({
    where: { projectId: project.id },
    orderBy: [{ status: "asc" }, { position: "asc" }],
    include: {
      assignee: { select: { id: true, name: true, initials: true, hue: true } },
      _count: { select: { comments: true } },
    },
  });

  const backlog = allTasks.filter((t) => t.sprintId === null);
  const sprintTasks = activeSprint
    ? allTasks.filter((t) => t.sprintId === activeSprint.id)
    : [];

  const committedHours = sprintTasks.reduce(
    (sum, t) => sum + (t.estimateHours ?? 0),
    0,
  );

  const weekdaysInSprint = activeSprint
    ? countWeekdaysInclusive(activeSprint.startsAt, activeSprint.endsAt)
    : 0;
  const targetHours = weekdaysInSprint * teamCount * PRODUCTIVE_HOURS_PER_DAY;

  return {
    project,
    activeSprint: activeSprint
      ? {
          id: activeSprint.id,
          name: activeSprint.name,
          startsAt: activeSprint.startsAt,
          endsAt: activeSprint.endsAt,
          daysLeft: Math.max(
            0,
            Math.ceil((activeSprint.endsAt.getTime() - Date.now()) / 86_400_000),
          ),
        }
      : null,
    backlog: backlog as unknown as BoardTask[],
    sprintTasks: sprintTasks as unknown as BoardTask[],
    capacity: {
      committedHours,
      targetHours,
      weekdaysInSprint,
      teamSize: teamCount,
      committedCount: sprintTasks.length,
    },
  };
}

// ── Cross-project overview ────────────────────────────────────────────────

export type ProjectSprintRow = {
  project: { id: string; key: string; name: string };
  activeSprint: {
    id: string;
    name: string;
    startsAt: Date;
    endsAt: Date;
    daysLeft: number;
  } | null;
  capacity: {
    committedHours: number;
    targetHours: number;
    committedCount: number;
    backlogCount: number;
  };
};

/** One row per project with its active sprint + capacity snapshot. Used by
 *  the global /sprints overview. Sorted by daysLeft asc (most urgent first),
 *  projects without an active sprint pushed to the bottom. */
export async function getAllProjectsSprints(): Promise<{
  rows: ProjectSprintRow[];
  teamSize: number;
}> {
  const [projects, teamSize] = await Promise.all([
    db.project.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        key: true,
        name: true,
        sprints: {
          where: { isActive: true },
          take: 1,
          select: { id: true, name: true, startsAt: true, endsAt: true },
        },
      },
    }),
    db.user.count(),
  ]);

  // One query for committed-hours-per-active-sprint.
  const activeSprintIds = projects
    .map((p) => p.sprints[0]?.id)
    .filter((id): id is string => Boolean(id));

  const [committedAggs, backlogCounts] = await Promise.all([
    db.task.groupBy({
      by: ["sprintId"],
      where: { sprintId: { in: activeSprintIds } },
      _sum: { estimateHours: true },
      _count: { id: true },
    }),
    db.task.groupBy({
      by: ["projectId"],
      where: { sprintId: null },
      _count: { id: true },
    }),
  ]);

  const committedBySprint = new Map(
    committedAggs.map((a) => [
      a.sprintId,
      { hours: a._sum.estimateHours ?? 0, count: a._count.id },
    ]),
  );
  const backlogByProject = new Map(backlogCounts.map((b) => [b.projectId, b._count.id]));

  const rows: ProjectSprintRow[] = projects.map((p) => {
    const sp = p.sprints[0] ?? null;
    const committed = sp ? committedBySprint.get(sp.id) ?? { hours: 0, count: 0 } : { hours: 0, count: 0 };
    const weekdays = sp ? countWeekdaysInclusive(sp.startsAt, sp.endsAt) : 0;
    const targetHours = weekdays * teamSize * PRODUCTIVE_HOURS_PER_DAY;

    return {
      project: { id: p.id, key: p.key, name: p.name },
      activeSprint: sp
        ? {
            id: sp.id,
            name: sp.name,
            startsAt: sp.startsAt,
            endsAt: sp.endsAt,
            daysLeft: Math.max(
              0,
              Math.ceil((sp.endsAt.getTime() - Date.now()) / 86_400_000),
            ),
          }
        : null,
      capacity: {
        committedHours: committed.hours,
        targetHours,
        committedCount: committed.count,
        backlogCount: backlogByProject.get(p.id) ?? 0,
      },
    };
  });

  // Sort: projects with active sprints first (asc by daysLeft), then the rest.
  rows.sort((a, b) => {
    if (a.activeSprint && !b.activeSprint) return -1;
    if (!a.activeSprint && b.activeSprint) return 1;
    if (a.activeSprint && b.activeSprint) {
      return a.activeSprint.daysLeft - b.activeSprint.daysLeft;
    }
    return a.project.name.localeCompare(b.project.name);
  });

  return { rows, teamSize };
}

function countWeekdaysInclusive(start: Date, end: Date): number {
  const a = new Date(start);
  a.setHours(0, 0, 0, 0);
  const b = new Date(end);
  b.setHours(0, 0, 0, 0);
  let count = 0;
  for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) count++;
  }
  return count;
}
