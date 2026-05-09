// Settings page (user-scoped, NOT under /p/[projectKey]).
// Three sections: Preferences (theme, motion, default), Projects (admin),
// Account (sign out).

import { Sidebar } from "@/components/sidebar";
import { KeyboardProvider } from "@/components/palette/keyboard-provider";
import { PreferencesForm } from "@/components/settings/preferences-form";
import { AccountSection } from "@/components/settings/account-section";
import { ProjectsSection } from "@/components/settings/projects-section";
import { getTeam } from "@/lib/data";
import { getAllProjects, getAllProjectsWithMeta, getDefaultProject } from "@/lib/project";
import { db } from "@/lib/db";
import { auth } from "@/auth";

export default async function SettingsPage() {
  const [session, team, projects, projectsMeta, defaultProject] = await Promise.all([
    auth(),
    getTeam(),
    getAllProjects(),
    getAllProjectsWithMeta(),
    getDefaultProject(),
  ]);

  if (!session?.user) return null;

  // Per-project counts for the Settings list.
  const counts = await db.task.groupBy({
    by: ["projectId"],
    _count: { id: true },
  });
  const taskCountByProject = new Map(counts.map((c) => [c.projectId, c._count.id]));

  const sprintCounts = await db.sprint.groupBy({
    by: ["projectId"],
    _count: { id: true },
  });
  const sprintCountByProject = new Map(
    sprintCounts.map((c) => [c.projectId, c._count.id]),
  );

  const projectRows = projectsMeta.map((p) => ({
    id: p.id,
    key: p.key,
    name: p.name,
    description: p.description,
    docsUrl: p.docsUrl,
    githubUrl: p.githubUrl,
    taskCount: taskCountByProject.get(p.id) ?? 0,
    sprintCount: sprintCountByProject.get(p.id) ?? 0,
  }));

  // Sidebar / keyboard provider need an active project context. Since
  // /settings is global, fall back to the default (first) project.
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
          <div className="mx-auto w-full max-w-[640px] px-8 py-10">
            <header className="mb-10">
              <h1 className="text-2xl font-semibold tracking-tight text-text">
                Settings
              </h1>
            </header>

            <PreferencesForm />

            <div className="mt-12">
              <ProjectsSection initialProjects={projectRows} />
            </div>

            <div className="mt-12">
              <AccountSection user={session.user} />
            </div>
          </div>
        </div>
      </main>
    </KeyboardProvider>
  );
}
