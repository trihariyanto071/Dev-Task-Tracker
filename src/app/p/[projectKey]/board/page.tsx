// Board page (project-scoped). Resolves project from URL `projectKey` param.

import { notFound } from "next/navigation";
import { differenceInDays } from "date-fns";
import { Sidebar } from "@/components/sidebar";
import { TopBar } from "@/components/topbar";
import { BoardClient } from "@/components/board/board-client";
import { KeyboardProvider } from "@/components/palette/keyboard-provider";
import { getBoardTasks, getTeam } from "@/lib/data";
import { getProjectByKey, getAllProjects } from "@/lib/project";
import { auth } from "@/auth";

export default async function BoardPage({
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

  if (!session?.user) return null; // middleware should redirect; guard is belt-and-braces
  if (!project) notFound();

  const sprint = project.activeSprint;
  const daysLeft = sprint ? Math.max(0, differenceInDays(sprint.endsAt, new Date())) : 0;

  const tasks = await getBoardTasks(project.id);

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
        <div className="flex flex-1 flex-col overflow-hidden">
          <TopBar
            projectName={project.name}
            projectKey={project.key}
            projectDescription={project.description}
            projectDocsUrl={project.docsUrl}
            projectGithubUrl={project.githubUrl}
            sprintName={sprint?.name ?? "No active sprint"}
            daysLeft={daysLeft}
            team={team}
            sessionUser={session.user}
          />
          <BoardClient
            initialTasks={tasks}
            projectId={project.id}
            projectKey={project.key}
            authorId={session.user.id}
            team={team}
          />
        </div>
      </main>
    </KeyboardProvider>
  );
}
