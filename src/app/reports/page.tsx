// Reports — global, cross-project. Aggregates cycle time / velocity /
// throughput across the whole org and surfaces per-project breakdown +
// weekly team productivity at the top (the headline view per the brief).

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Sidebar } from "@/components/sidebar";
import { KeyboardProvider } from "@/components/palette/keyboard-provider";
import { LineChart } from "@/components/reports/line-chart";
import { BarChart } from "@/components/reports/bar-chart";
import { HorizontalBars } from "@/components/reports/horizontal-bars";
import { Sparkline } from "@/components/reports/sparkline";
import { TeamSection } from "@/components/reports/team-section";
import {
  getReportsData,
  cycleTimeSentence,
  velocitySentence,
  throughputSentence,
} from "@/lib/reports";
import { getTeamActivity } from "@/lib/team-activity";
import { getTeam } from "@/lib/data";
import { getAllProjects, getDefaultProject } from "@/lib/project";
import { auth } from "@/auth";

export default async function ReportsPage() {
  const [session, projects, defaultProject, data, team, teamActivity] = await Promise.all([
    auth(),
    getAllProjects(),
    getDefaultProject(),
    getReportsData(),
    getTeam(),
    getTeamActivity(),
  ]);

  if (!session?.user) return null;

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-8 text-center">
        <div className="max-w-md">
          <h1 className="mb-2 text-xl font-semibold text-text">No projects yet</h1>
          <p className="text-sm text-text-muted">
            Create a project in <Link href="/settings#projects" className="text-text underline decoration-border underline-offset-2 hover:decoration-text">Settings</Link>, then seed sample data with{" "}
            <code className="font-mono text-xs">npm run db:seed</code>.
          </p>
        </div>
      </main>
    );
  }

  const cycleSentence = cycleTimeSentence(data.cycleTime.series);
  const velSentence = velocitySentence(data.velocity);
  const tpSentence = throughputSentence(data.throughput);

  const cyclePoints = data.cycleTime.series
    .filter((p) => p.medianHours !== null)
    .map((p) => ({
      label: p.window.label,
      value: p.medianHours!,
      display: `${(p.medianHours! / 24).toFixed(1)} days`,
    }));
  const cycleYMax = cyclePoints.length
    ? Math.max(...cyclePoints.map((p) => p.value)) * 1.2
    : 24 * 4;

  const totalCycleOutliers = data.cycleTime.series.reduce((s, p) => s + p.outlierCount, 0);

  const velocityBars = data.velocity.map((v) => ({
    label: v.window.label,
    value: v.totalHours,
    display: `${v.totalHours}h`,
  }));
  const velYMax = velocityBars.length
    ? Math.max(...velocityBars.map((b) => b.value)) * 1.2
    : 40;

  const sparkPoints = data.throughput.map((w) => ({
    // Explicit "en-US" locale: matches lib/utils.ts relativeTime() so the
    // app speaks one date dialect everywhere. Avoids hydration mismatches
    // if the server's NODE locale ever differs from the client's browser.
    label: w.weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    value: w.count,
  }));

  // Sidebar / keyboard provider need a "current project" anchor for shortcuts.
  // /reports is global, so use the default (first) project as a fallback so
  // g-keys still resolve.
  const activeKey = defaultProject?.key ?? "";
  const activeName = defaultProject?.name ?? "DevTrack";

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
          <div className="mx-auto w-full max-w-[960px] px-4 py-10 sm:px-8">
            <header className="mb-10">
              <h1 className="text-2xl font-semibold tracking-tight text-text">Reports</h1>
              <p className="mt-1 text-sm text-text-muted">
                Across {data.projectCount}{" "}
                {data.projectCount === 1 ? "project" : "projects"} · last{" "}
                {data.windows.length}{" "}
                {data.windows.length === 1 ? "window" : "windows"}
              </p>
            </header>

            {/* Headline: weekly team productivity, the primary surface here. */}
            <section className="mb-16">
              <TeamSection activity={teamActivity} showProjectBreakdown={true} />
            </section>

            {/* Per-project breakdown — at-a-glance of which project shipped what. */}
            {data.byProject.length > 0 && (
              <section className="mb-16">
                <h2 className="mb-2 text-base font-semibold text-text">By project</h2>
                <p className="mb-6 max-w-[60ch] text-sm text-text">
                  Completed work in the latest sprint window. Click a project to open its board.
                </p>
                <ProjectBreakdownTable rows={data.byProject} />
              </section>
            )}

            <section className="mb-16">
              <h2 className="mb-2 text-base font-semibold text-text">Cycle time</h2>
              <p className="mb-6 max-w-[60ch] text-sm text-text">{cycleSentence}</p>

              {cyclePoints.length > 0 ? (
                <>
                  <LineChart points={cyclePoints} yMax={cycleYMax} yFormat="days" />
                  {totalCycleOutliers > 0 && (
                    <p className="mt-2 text-2xs text-text-faint">
                      ({totalCycleOutliers} {totalCycleOutliers === 1 ? "task" : "tasks"} {">"}14d excluded from median)
                    </p>
                  )}
                </>
              ) : (
                <EmptyChart label="No completed tasks yet across these windows." />
              )}

              {data.cycleTime.byStage && (
                <div className="mt-8">
                  <h3 className="mb-3 text-2xs font-medium text-text-faint">By stage, current window</h3>
                  <HorizontalBars
                    rows={[
                      { label: "To Do", hours: data.cycleTime.byStage.todo },
                      { label: "In Progress", hours: data.cycleTime.byStage.inProgress },
                      { label: "In Review", hours: data.cycleTime.byStage.review },
                    ]}
                  />
                </div>
              )}
            </section>

            <section className="mb-16">
              <h2 className="mb-2 text-base font-semibold text-text">Velocity</h2>
              <p className="mb-6 max-w-[60ch] text-sm text-text">{velSentence}</p>
              {velocityBars.some((b) => b.value > 0) ? (
                <BarChart bars={velocityBars} yMax={velYMax} yFormat="hours" />
              ) : (
                <EmptyChart label="No estimated work shipped yet." />
              )}
            </section>

            <section className="mb-12">
              <h2 className="mb-2 text-base font-semibold text-text">Throughput</h2>
              <p className="mb-6 max-w-[60ch] text-sm text-text">{tpSentence}</p>
              {sparkPoints.some((p) => p.value > 0) ? (
                <Sparkline points={sparkPoints} />
              ) : (
                <EmptyChart label="No tasks completed in the last 12 weeks." />
              )}
            </section>
          </div>
        </div>
      </main>
    </KeyboardProvider>
  );
}

function ProjectBreakdownTable({
  rows,
}: {
  rows: {
    id: string;
    key: string;
    name: string;
    completedCount: number;
    completedHours: number;
    medianCycleHours: number | null;
  }[];
}) {
  return (
    <ul className="divide-y divide-border-soft border-y border-border-soft">
      {rows.map((r) => (
        <li key={r.id}>
          <a
            href={`/p/${r.key}/board`}
            className="group flex items-center gap-4 py-3 transition-colors duration-120 ease-out-quart hover:bg-surface-2/40"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text">{r.name}</p>
              <p className="mt-0.5 font-mono text-2xs text-text-faint">{r.key}</p>
            </div>

            <div className="shrink-0 text-right">
              <p className="text-xs text-text nums">
                {r.completedCount > 0 ? (
                  <>
                    <span className="font-medium">{r.completedHours}h</span>
                    <span className="text-text-faint"> · </span>
                    <span>{r.completedCount} done</span>
                  </>
                ) : (
                  <span className="text-text-faint">No work shipped</span>
                )}
              </p>
              {r.medianCycleHours !== null && (
                <p className="mt-0.5 text-2xs text-text-muted nums">
                  {(r.medianCycleHours / 24).toFixed(1)}d median cycle
                </p>
              )}
            </div>

            <ChevronRight
              size={14}
              className="shrink-0 text-text-faint transition-colors group-hover:text-text-muted"
              aria-hidden
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex h-32 items-center justify-center rounded border border-dashed border-border-soft text-xs text-text-faint">
      {label}
    </div>
  );
}
