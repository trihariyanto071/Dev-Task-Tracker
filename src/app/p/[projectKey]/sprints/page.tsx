// Sprints page (project-scoped). Two-pane Backlog ↔ Active Sprint planning
// for the project resolved from URL `projectKey`.

import { notFound } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { KeyboardProvider } from "@/components/palette/keyboard-provider";
import { SprintsClient } from "@/components/sprints/sprints-client";
import { getSprintsData } from "@/lib/sprints";
import { getTeam } from "@/lib/data";
import { getProjectByKey, getAllProjects } from "@/lib/project";
import { auth } from "@/auth";

export default async function SprintsPage({
  params,
}: {
  params: Promise<{ projectKey: string }>;
}) {
  const { projectKey } = await params;

  const [session, project, projects, team] = await Promise.all([
    auth(),
    getProjectByKey(projectKey),
    getAllProjects(),
    getTeam(),
  ]);

  if (!session?.user) return null;
  if (!project) notFound();

  const data = await getSprintsData(project.id);

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-8 text-center">
        <div className="max-w-md">
          <h1 className="mb-2 text-xl font-semibold text-text">No project yet</h1>
          <p className="text-sm text-text-muted">
            Run the seed script: <code className="font-mono text-xs">npm run db:seed</code>
          </p>
        </div>
      </main>
    );
  }

  return (
    <KeyboardProvider
      currentUser={{ id: session.user.id }}
      currentProject={{ id: project.id, name: project.name, key: project.key }}
      projects={projects}
    >
      <main className="flex h-screen overflow-hidden bg-bg text-text">
        <Sidebar
          activeProjectName={project.name}
          activeProjectKey={project.key}
          projects={projects}
          team={team}
          sessionUser={session.user}
        />
        <div className="flex-1 overflow-y-auto">
          <SprintsClient
            initialBacklog={data.backlog}
            initialSprintTasks={data.sprintTasks}
            activeSprint={data.activeSprint}
            projectKey={project.key}
            capacityTargetHours={data.capacity.targetHours}
          />
        </div>
      </main>
    </KeyboardProvider>
  );
}
