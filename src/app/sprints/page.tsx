// Sprints — global overview. One row per project with active sprint +
// capacity bar. Click → drill into per-project planning at /p/[key]/sprints.
//
// Sort: projects with active sprints first (asc by daysLeft, most urgent
// at top); then projects without an active sprint, alphabetical.

import Link from "next/link";
import { ChevronRight, Calendar } from "lucide-react";
import { Sidebar } from "@/components/sidebar";
import { KeyboardProvider } from "@/components/palette/keyboard-provider";
import { getAllProjectsSprints } from "@/lib/sprints";
import { getTeam } from "@/lib/data";
import { getAllProjects, getDefaultProject } from "@/lib/project";
import { auth } from "@/auth";

export default async function SprintsPage() {
  const [session, projects, defaultProject, team, overview] = await Promise.all([
    auth(),
    getAllProjects(),
    getDefaultProject(),
    getTeam(),
    getAllProjectsSprints(),
  ]);

  if (!session?.user) return null;

  const activeKey = defaultProject?.key ?? "";
  const activeName = defaultProject?.name ?? "DevTrack";

  const totalActive = overview.rows.filter((r) => r.activeSprint).length;
  const totalCommittedHours = overview.rows.reduce(
    (s, r) => s + r.capacity.committedHours,
    0,
  );
  const totalTargetHours = overview.rows.reduce(
    (s, r) => s + r.capacity.targetHours,
    0,
  );

  return (
    <KeyboardProvider
      currentUser={{ id: session.user.id }}
      currentProject={
        defaultProject
          ? { id: defaultProject.id, name: defaultProject.name, key: defaultProject.key }
          : null
      }
      projects={projects}
    >
      <main className="flex h-screen overflow-hidden bg-bg text-text">
        <Sidebar
          activeProjectName={activeName}
          activeProjectKey={activeKey}
          projects={projects}
          team={team}
          sessionUser={session.user}
        />

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[860px] px-4 py-10 sm:px-8">
            <header className="mb-10">
              <h1 className="text-2xl font-semibold tracking-tight text-text">Sprints</h1>
              <p className="mt-1 text-sm text-text-muted">
                {overview.rows.length === 0 ? (
                  <>No projects yet.</>
                ) : totalActive === 0 ? (
                  <>
                    {overview.rows.length}{" "}
                    {overview.rows.length === 1 ? "project" : "projects"} · no active sprints
                  </>
                ) : (
                  <>
                    <span className="nums">{totalActive}</span> active{" "}
                    {totalActive === 1 ? "sprint" : "sprints"} across{" "}
                    <span className="nums">{overview.rows.length}</span>{" "}
                    {overview.rows.length === 1 ? "project" : "projects"} ·{" "}
                    <span className="nums">{totalCommittedHours}h</span> committed of{" "}
                    <span className="nums">{totalTargetHours}h</span> capacity
                  </>
                )}
              </p>
            </header>

            {overview.rows.length === 0 ? (
              <EmptyState />
            ) : (
              <ul className="space-y-3">
                {overview.rows.map((row) => (
                  <li key={row.project.id}>
                    <SprintRow row={row} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </main>
    </KeyboardProvider>
  );
}

function SprintRow({
  row,
}: {
  row: {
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
}) {
  const { project, activeSprint, capacity } = row;
  const utilization =
    capacity.targetHours > 0 ? Math.min(1, capacity.committedHours / capacity.targetHours) : 0;
  const overCapacity = capacity.committedHours > capacity.targetHours && capacity.targetHours > 0;

  return (
    <a
      href={`/p/${project.key}/sprints`}
      className="group block rounded border border-border bg-surface px-5 py-4 transition-colors duration-120 ease-out-quart hover:bg-surface-2/60"
    >
      <div className="flex items-start gap-4">
        {/* Title block */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium text-text">{project.name}</h3>
            <span className="font-mono text-2xs text-text-faint">{project.key}</span>
          </div>

          {activeSprint ? (
            <p className="mt-1 flex items-center gap-1.5 text-xs text-text-muted">
              <Calendar size={11} className="text-text-faint" aria-hidden />
              <span>{activeSprint.name}</span>
              <span className="text-text-faint">·</span>
              <span className="nums">{activeSprint.daysLeft}d left</span>
            </p>
          ) : (
            <p className="mt-1 text-xs text-text-faint">
              No active sprint · {capacity.backlogCount}{" "}
              {capacity.backlogCount === 1 ? "task" : "tasks"} in backlog
            </p>
          )}

          {/* Capacity bar — only renders if there's an active sprint */}
          {activeSprint && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-2xs nums">
                <span className="text-text-muted">
                  <span
                    className={
                      overCapacity ? "font-medium text-priority-high" : "font-medium text-text"
                    }
                  >
                    {capacity.committedHours}h
                  </span>
                  <span className="text-text-faint"> / {capacity.targetHours}h</span>
                </span>
                <span className="text-text-faint">
                  {capacity.committedCount}{" "}
                  {capacity.committedCount === 1 ? "task" : "tasks"} ·{" "}
                  {capacity.backlogCount} in backlog
                </span>
              </div>
              <div
                className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2"
                role="progressbar"
                aria-valuenow={Math.round(utilization * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Sprint capacity used"
              >
                <div
                  className={
                    overCapacity
                      ? "h-full bg-priority-high transition-[width] duration-200 ease-out-quart"
                      : "h-full bg-accent transition-[width] duration-200 ease-out-quart"
                  }
                  style={{ width: `${utilization * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <ChevronRight
          size={14}
          className="mt-1 shrink-0 text-text-faint transition-colors group-hover:text-text-muted"
          aria-hidden
        />
      </div>
    </a>
  );
}

function EmptyState() {
  return (
    <div className="rounded border border-dashed border-border-soft px-6 py-12 text-center">
      <h2 className="text-sm font-medium text-text">No projects yet</h2>
      <p className="mt-2 text-xs text-text-muted">
        Create a project in{" "}
        <Link
          href="/settings#projects"
          className="text-text underline decoration-border underline-offset-2 hover:decoration-text"
        >
          Settings
        </Link>{" "}
        to start tracking sprints.
      </p>
    </div>
  );
}
