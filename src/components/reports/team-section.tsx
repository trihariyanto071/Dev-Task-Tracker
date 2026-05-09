// Team activity section for /reports. Cross-project view of who did what
// over the last 7 days.
//
// Anti-leaderboard: alphabetical sort, inactive members shown plainly, no
// ranking / variance / percentile. Per-project chips show WHERE the work
// landed (since it's now cross-project) without ranking projects either.

// next/link rejects external + dynamic-segment hrefs in typed-routes mode;
// internal navigation is fine via plain <a> here since we don't need prefetch.
import { Avatar } from "@/components/ui/avatar";
import type { TeamMemberActivity, ProjectContribution } from "@/lib/team-activity";

export function TeamSection({
  activity,
  heading = "This week's team",
  showProjectBreakdown = true,
}: {
  activity: TeamMemberActivity[];
  heading?: string;
  /** Toggle the per-project chip strip (off on per-project pages, on global). */
  showProjectBreakdown?: boolean;
}) {
  const activeCount = activity.filter((m) => m.completedCount > 0 || m.currentTask).length;
  const totalHours = activity.reduce((s, m) => s + m.completedHours, 0);
  const totalDone = activity.reduce((s, m) => s + m.completedCount, 0);

  return (
    <section>
      <h2 className="mb-2 text-base font-semibold text-text">{heading}</h2>

      {/* Aggregate sentence — the at-a-glance value for the section. */}
      <p className="mb-6 max-w-[60ch] text-sm text-text">
        {activeCount === 0 ? (
          <>No completed tasks across the team in the last 7 days.</>
        ) : (
          <>
            <span className="font-medium nums">{activeCount}</span> of{" "}
            <span className="nums">{activity.length}</span> members shipped{" "}
            <span className="font-medium nums">{totalDone}</span>{" "}
            {totalDone === 1 ? "task" : "tasks"} totalling{" "}
            <span className="font-medium nums">{totalHours}h</span> over the last 7 days.
          </>
        )}
      </p>

      <ul className="divide-y divide-border-soft">
        {activity.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            showProjectBreakdown={showProjectBreakdown}
          />
        ))}
      </ul>
    </section>
  );
}

function MemberRow({
  member,
  showProjectBreakdown,
}: {
  member: TeamMemberActivity;
  showProjectBreakdown: boolean;
}) {
  const hasCompleted = member.completedCount > 0;

  return (
    <li className="flex items-start gap-3 py-3">
      <div className="shrink-0 pt-0.5">
        {member.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={member.image}
            alt=""
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <Avatar
            initials={member.initials}
            hue={member.hue}
            size="md"
            title={member.name}
          />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">{member.name}</p>
        {member.currentTask ? (
          <p className="mt-0.5 text-xs text-text-muted">
            <span>On: </span>
            <a
              href={`/p/${member.currentTask.projectKey}/board?task=${member.currentTask.projectKey}-${member.currentTask.number}`}
              className="text-text hover:text-accent transition-colors duration-120 ease-out-quart"
            >
              {member.currentTask.title}
            </a>
            <span className="ml-1.5 font-mono text-2xs text-text-faint">
              {member.currentTask.projectKey}
            </span>
          </p>
        ) : (
          <p className="mt-0.5 text-xs text-text-faint">On: (none)</p>
        )}

        {showProjectBreakdown && member.completedByProject.length > 0 && (
          <ProjectChips contributions={member.completedByProject} />
        )}
      </div>

      <div className="shrink-0 text-right">
        {hasCompleted ? (
          <p className="text-xs text-text nums">
            <span className="font-medium">{member.completedHours}h</span>
            <span className="text-text-faint"> · </span>
            <span>{member.completedCount} done</span>
          </p>
        ) : (
          <p className="text-xs text-text-faint">No completed tasks</p>
        )}
      </div>
    </li>
  );
}

function ProjectChips({ contributions }: { contributions: ProjectContribution[] }) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {contributions.map((c) => (
        <span
          key={c.projectKey}
          title={`${c.projectName}: ${c.count} ${c.count === 1 ? "task" : "tasks"} (${c.hours}h)`}
          className="inline-flex items-center gap-1 rounded border border-border-soft bg-surface px-1.5 py-0.5 text-2xs text-text-muted"
        >
          <span className="font-mono">{c.projectKey}</span>
          <span className="text-text-faint nums">·</span>
          <span className="nums">
            {c.count}
            <span className="text-text-faint"> · </span>
            {c.hours}h
          </span>
        </span>
      ))}
    </div>
  );
}
