// Reports aggregation: cycle time, velocity, throughput.
//
// CROSS-PROJECT: every metric aggregates over the whole org, not a single
// project. Sprints from different projects are aligned by their startsAt
// dates and grouped into "windows" — each window represents a calendar
// period containing one or more sprints. Per-project breakdown is exposed
// separately for the at-a-glance table on /reports.
//
// Window strategy: take the last `WINDOW_COUNT` distinct sprint date ranges
// across all projects, ordered chronologically. A window's label uses the
// most-active project's sprint name (most tasks). Every window has a
// (start, end) bounding all the sprints inside it; metrics inside the
// window aggregate ALL tasks belonging to ALL sprints in that window.

import { db } from "@/lib/db";

const WINDOW_COUNT = 4;
const OUTLIER_DAYS = 14;
const HOURS_PER_DAY = 24;

export type SprintReport = {
  id: string;
  name: string;
  startsAt: Date;
  endsAt: Date;
  isActive: boolean;
};

export type ReportWindow = {
  /** Display label for charts. Picked from the dominant sprint in the window. */
  label: string;
  startsAt: Date;
  endsAt: Date;
  /** All sprints (across projects) included in this window. */
  sprints: SprintReport[];
  /** True if any sprint in the window is currently active. */
  isActive: boolean;
};

export type CycleTimePoint = {
  window: ReportWindow;
  medianHours: number | null;
  count: number;
  outlierCount: number;
};

export type ByStageHours = {
  todo: number;
  inProgress: number;
  review: number;
};

export type VelocityPoint = {
  window: ReportWindow;
  totalHours: number;
  taskCount: number;
};

export type ThroughputPoint = {
  weekStart: Date;
  count: number;
};

export type ProjectBreakdownRow = {
  id: string;
  key: string;
  name: string;
  /** Tasks done within the most recent active window. */
  completedCount: number;
  /** Sum of estimateHours for those tasks. */
  completedHours: number;
  /** Median cycle time (hours) within the same window — null if no data. */
  medianCycleHours: number | null;
};

export type ReportsData = {
  windows: ReportWindow[];
  cycleTime: {
    series: CycleTimePoint[];
    /** By-stage breakdown for the most recent (active) window, across all projects. */
    byStage: ByStageHours | null;
  };
  velocity: VelocityPoint[];
  throughput: ThroughputPoint[];
  /** Per-project rollup for the most recent window. Empty if no projects. */
  byProject: ProjectBreakdownRow[];
  /** Total project count (used for "N projects" header copy). */
  projectCount: number;
};

export async function getReportsData(): Promise<ReportsData | null> {
  const projectCount = await db.project.count();
  if (projectCount === 0) return null;

  // Pull every sprint across every project, ordered by startsAt desc.
  // We'll group into windows below.
  const allSprints = await db.sprint.findMany({
    orderBy: { startsAt: "desc" },
    select: {
      id: true,
      name: true,
      startsAt: true,
      endsAt: true,
      isActive: true,
      projectId: true,
      project: { select: { id: true, key: true, name: true } },
    },
  });

  if (allSprints.length === 0) {
    return {
      windows: [],
      cycleTime: { series: [], byStage: null },
      velocity: [],
      throughput: [],
      byProject: [],
      projectCount,
    };
  }

  // ── Group sprints into time windows ─────────────────────────────────────
  // Strategy: bucket by startsAt rounded to the nearest day. Sprints that
  // start within 3 days of each other land in the same window. This keeps
  // cross-project alignment loose enough that "Sprint 12" in project A and
  // "Sprint 3" in project B (started same week) chart together.
  const windowsAsc = bucketSprintsIntoWindows(allSprints);
  // Take the last WINDOW_COUNT windows, in chronological order.
  const windows = windowsAsc.slice(-WINDOW_COUNT);
  const windowSprintIds = new Set(windows.flatMap((w) => w.sprints.map((s) => s.id)));

  // ── Pull every task whose sprintId belongs to one of the active windows.
  const tasks = await db.task.findMany({
    where: { sprintId: { in: Array.from(windowSprintIds) } },
    select: {
      id: true,
      sprintId: true,
      projectId: true,
      status: true,
      estimateHours: true,
    },
  });

  const events = await db.taskEvent.findMany({
    where: {
      taskId: { in: tasks.map((t) => t.id) },
      type: "STATUS_CHANGED",
    },
    orderBy: { createdAt: "asc" },
    select: { taskId: true, data: true, createdAt: true },
  });

  const eventsByTask = new Map<string, typeof events>();
  for (const ev of events) {
    if (!eventsByTask.has(ev.taskId)) eventsByTask.set(ev.taskId, []);
    eventsByTask.get(ev.taskId)!.push(ev);
  }

  // Sprint id → window index, for quick lookup.
  const sprintToWindow = new Map<string, number>();
  windows.forEach((w, i) => w.sprints.forEach((s) => sprintToWindow.set(s.id, i)));

  // ── Cycle time series: one point per window (median across all DONE tasks). ──
  const cycleSeries: CycleTimePoint[] = windows.map((win) => {
    const winTasks = tasks.filter(
      (t) => t.sprintId && sprintToWindow.get(t.sprintId) === windows.indexOf(win) && t.status === "DONE",
    );
    const cycleHours = collectCycleHours(winTasks, eventsByTask);
    const outlierCount = cycleHours.filter((h) => h > OUTLIER_DAYS * HOURS_PER_DAY).length;
    const filtered = cycleHours.filter((h) => h <= OUTLIER_DAYS * HOURS_PER_DAY);
    const medianHours = filtered.length ? median(filtered) : null;
    return {
      window: win,
      medianHours,
      count: cycleHours.length,
      outlierCount,
    };
  });

  // ── By-stage breakdown for the most recent (active) window. ─────────────
  const activeWindow = windows.find((w) => w.isActive) ?? windows[windows.length - 1];
  const byStage = activeWindow
    ? computeByStage(activeWindow, tasks, eventsByTask, sprintToWindow, windows.indexOf(activeWindow))
    : null;

  // ── Velocity: sum of estimateHours per window, DONE only, across projects.
  const velocity: VelocityPoint[] = windows.map((win) => {
    const idx = windows.indexOf(win);
    const done = tasks.filter(
      (t) => t.sprintId && sprintToWindow.get(t.sprintId) === idx && t.status === "DONE",
    );
    const totalHours = done.reduce((sum, t) => sum + (t.estimateHours ?? 0), 0);
    return { window: win, totalHours, taskCount: done.length };
  });

  // ── Throughput: tasks completed per week, last 12 weeks, across projects.
  const throughput = computeThroughput(events, windows[0].startsAt);

  // ── Per-project breakdown for the active window. ────────────────────────
  const byProject = activeWindow ? computeByProject(activeWindow, tasks, eventsByTask, allSprints) : [];

  return {
    windows,
    cycleTime: { series: cycleSeries, byStage },
    velocity,
    throughput,
    byProject,
    projectCount,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────────

function bucketSprintsIntoWindows(
  sprints: {
    id: string;
    name: string;
    startsAt: Date;
    endsAt: Date;
    isActive: boolean;
    project: { id: string; key: string; name: string };
  }[],
): ReportWindow[] {
  // Sort ASC by startsAt for the bucketing pass.
  const sorted = [...sprints].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const BUCKET_MS = 3 * 24 * 60 * 60 * 1000; // 3-day grouping window

  const buckets: typeof sorted[] = [];
  for (const s of sorted) {
    const last = buckets[buckets.length - 1];
    if (
      last &&
      Math.abs(s.startsAt.getTime() - last[0].startsAt.getTime()) <= BUCKET_MS
    ) {
      last.push(s);
    } else {
      buckets.push([s]);
    }
  }

  return buckets.map((bucket): ReportWindow => {
    // Window label = name of the sprint with the lowest project key (deterministic).
    const labelSource = [...bucket].sort((a, b) =>
      a.project.key.localeCompare(b.project.key),
    )[0];
    return {
      label: labelSource.name,
      startsAt: new Date(Math.min(...bucket.map((s) => s.startsAt.getTime()))),
      endsAt: new Date(Math.max(...bucket.map((s) => s.endsAt.getTime()))),
      sprints: bucket.map(toSprintReport),
      isActive: bucket.some((s) => s.isActive),
    };
  });
}

function collectCycleHours(
  tasks: { id: string }[],
  eventsByTask: Map<string, { data: unknown; createdAt: Date }[]>,
): number[] {
  const out: number[] = [];
  for (const t of tasks) {
    const evs = eventsByTask.get(t.id);
    if (!evs) continue;
    const cycleStartEv = evs.find((e) => {
      const d = e.data as { from?: string; to?: string };
      return d.to === "TODO" || d.to === "IN_PROGRESS";
    });
    const doneEv = evs.find((e) => {
      const d = e.data as { from?: string; to?: string };
      return d.to === "DONE";
    });
    if (!cycleStartEv || !doneEv) continue;
    const ms = doneEv.createdAt.getTime() - cycleStartEv.createdAt.getTime();
    if (ms <= 0) continue;
    out.push(ms / 3_600_000);
  }
  return out;
}

function computeByStage(
  _window: ReportWindow,
  tasks: { id: string; sprintId: string | null; status: string }[],
  eventsByTask: Map<string, { data: unknown; createdAt: Date }[]>,
  sprintToWindow: Map<string, number>,
  windowIndex: number,
): ByStageHours | null {
  const winDone = tasks.filter(
    (t) => t.sprintId && sprintToWindow.get(t.sprintId) === windowIndex && t.status === "DONE",
  );
  if (winDone.length === 0) return null;

  const todoMs: number[] = [];
  const ipMs: number[] = [];
  const reviewMs: number[] = [];

  for (const t of winDone) {
    const evs = eventsByTask.get(t.id);
    if (!evs) continue;
    const find = (to: string) =>
      evs.find((e) => (e.data as { to?: string }).to === to)?.createdAt;
    const todoStart = find("TODO");
    const ipStart = find("IN_PROGRESS");
    const reviewStart = find("REVIEW");
    const doneAt = find("DONE");
    if (todoStart && ipStart) todoMs.push(ipStart.getTime() - todoStart.getTime());
    if (ipStart && reviewStart) ipMs.push(reviewStart.getTime() - ipStart.getTime());
    if (reviewStart && doneAt) reviewMs.push(doneAt.getTime() - reviewStart.getTime());
  }

  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length / 3_600_000 : 0);
  return { todo: avg(todoMs), inProgress: avg(ipMs), review: avg(reviewMs) };
}

function computeByProject(
  window: ReportWindow,
  tasks: { id: string; sprintId: string | null; projectId: string; status: string; estimateHours: number | null }[],
  eventsByTask: Map<string, { data: unknown; createdAt: Date }[]>,
  allSprints: { id: string; project: { id: string; key: string; name: string } }[],
): ProjectBreakdownRow[] {
  const sprintIdsInWindow = new Set(window.sprints.map((s) => s.id));
  const tasksInWindow = tasks.filter((t) => t.sprintId && sprintIdsInWindow.has(t.sprintId));

  // Map projectId → { project info, completed tasks }
  const projects = new Map<string, { project: { id: string; key: string; name: string }; tasks: typeof tasksInWindow }>();
  for (const sp of allSprints) {
    if (!sprintIdsInWindow.has(sp.id)) continue;
    if (!projects.has(sp.project.id)) {
      projects.set(sp.project.id, { project: sp.project, tasks: [] });
    }
  }
  for (const t of tasksInWindow) {
    const entry = projects.get(t.projectId);
    if (entry && t.status === "DONE") entry.tasks.push(t);
  }

  return Array.from(projects.values())
    .map(({ project, tasks: doneTasks }) => {
      const cycleHours = collectCycleHours(doneTasks, eventsByTask).filter(
        (h) => h <= OUTLIER_DAYS * HOURS_PER_DAY,
      );
      return {
        id: project.id,
        key: project.key,
        name: project.name,
        completedCount: doneTasks.length,
        completedHours: doneTasks.reduce((s, t) => s + (t.estimateHours ?? 0), 0),
        medianCycleHours: cycleHours.length ? median(cycleHours) : null,
      };
    })
    // Alphabetical by name — anti-leaderboard, same principle as TeamSection.
    .sort((a, b) => a.name.localeCompare(b.name));
}

function computeThroughput(
  events: { data: unknown; createdAt: Date }[],
  windowStart: Date,
): ThroughputPoint[] {
  const doneEvents = events.filter((e) => (e.data as { to?: string }).to === "DONE");
  const weeks = new Map<number, number>();
  for (const ev of doneEvents) {
    const ws = startOfWeek(ev.createdAt);
    if (ws.getTime() < windowStart.getTime() - 7 * 24 * 3_600_000) continue;
    weeks.set(ws.getTime(), (weeks.get(ws.getTime()) ?? 0) + 1);
  }
  const out: ThroughputPoint[] = [];
  const lastWeek = startOfWeek(new Date());
  for (let i = 11; i >= 0; i--) {
    const w = new Date(lastWeek);
    w.setDate(lastWeek.getDate() - i * 7);
    out.push({ weekStart: w, count: weeks.get(w.getTime()) ?? 0 });
  }
  return out;
}

function startOfWeek(d: Date): Date {
  const out = new Date(d);
  const dow = (out.getDay() + 6) % 7;
  out.setHours(0, 0, 0, 0);
  out.setDate(out.getDate() - dow);
  return out;
}

function toSprintReport(s: { id: string; name: string; startsAt: Date; endsAt: Date; isActive: boolean }): SprintReport {
  return { id: s.id, name: s.name, startsAt: s.startsAt, endsAt: s.endsAt, isActive: s.isActive };
}

function median(nums: number[]): number {
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// ── Sentence templates (used by the page lead lines) ─────────────────────

export function cycleTimeSentence(series: CycleTimePoint[]): string {
  const last = series[series.length - 1];
  const prev = series[series.length - 2];
  if (!last || last.medianHours === null) {
    return "Not enough data yet to report cycle time.";
  }
  const lastDays = (last.medianHours / HOURS_PER_DAY).toFixed(1);
  if (!prev || prev.medianHours === null) {
    return `Tasks shipped in ${lastDays} days median this window.`;
  }
  const prevDays = (prev.medianHours / HOURS_PER_DAY).toFixed(1);
  const delta = last.medianHours - prev.medianHours;
  const STEADY = 0.3 * HOURS_PER_DAY;
  if (Math.abs(delta) < STEADY) {
    return `Cycle time holding steady around ${lastDays} days.`;
  }
  if (delta < 0) {
    return `Tasks shipped in ${lastDays} days median this window, down from ${prevDays} last window.`;
  }
  return `Tasks took ${lastDays} days median this window, up from ${prevDays} last window, watch this.`;
}

export function velocitySentence(velocity: VelocityPoint[]): string {
  const last = velocity[velocity.length - 1];
  const prev = velocity[velocity.length - 2];
  if (!last) return "No velocity data yet.";
  if (!prev || prev.totalHours === 0) {
    return `Team shipped ${last.totalHours}h estimated work this window.`;
  }
  const delta = last.totalHours - prev.totalHours;
  if (Math.abs(delta) < 5) {
    return `Team shipped ${last.totalHours}h this window, holding steady with last window's ${prev.totalHours}h.`;
  }
  if (delta > 0) {
    return `Team shipped ${last.totalHours}h this window, up from ${prev.totalHours}h.`;
  }
  return `Team shipped ${last.totalHours}h this window, down from ${prev.totalHours}h.`;
}

export function throughputSentence(throughput: ThroughputPoint[]): string {
  if (throughput.length === 0) return "No throughput data yet.";
  const total = throughput.reduce((sum, w) => sum + w.count, 0);
  const avg = (total / throughput.length).toFixed(1);
  return `${avg} tasks completed per week on average over the last ${throughput.length} weeks.`;
}
