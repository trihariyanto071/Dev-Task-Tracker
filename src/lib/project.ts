// Project resolution + listing helpers. Used by /p/[projectKey] layout
// (validates URL key) and by sidebar/quick-capture (lists projects).

import { db } from "@/lib/db";

export type ProjectSummary = {
  id: string;
  key: string;
  name: string;
};

export type ProjectMeta = ProjectSummary & {
  description: string | null;
  docsUrl: string | null;
  githubUrl: string | null;
};

export type ProjectWithActiveSprint = ProjectMeta & {
  activeSprint: {
    id: string;
    name: string;
    startsAt: Date;
    endsAt: Date;
  } | null;
};

/** Single project by URL key. Returns null if not found (caller does notFound). */
export async function getProjectByKey(key: string): Promise<ProjectWithActiveSprint | null> {
  const project = await db.project.findUnique({
    where: { key },
    include: {
      sprints: {
        where: { isActive: true },
        take: 1,
        select: { id: true, name: true, startsAt: true, endsAt: true },
      },
    },
  });
  if (!project) return null;
  return {
    id: project.id,
    key: project.key,
    name: project.name,
    description: project.description,
    docsUrl: project.docsUrl,
    githubUrl: project.githubUrl,
    activeSprint: project.sprints[0] ?? null,
  };
}

/** All projects, sorted by createdAt asc. Used by sidebar switcher + Quick Capture. */
export async function getAllProjects(): Promise<ProjectSummary[]> {
  return db.project.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, key: true, name: true },
  });
}

/** All projects with meta (description, docs, github). Used by Settings > Projects. */
export async function getAllProjectsWithMeta(): Promise<ProjectMeta[]> {
  return db.project.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      docsUrl: true,
      githubUrl: true,
    },
  });
}

/** First project (oldest). Used as the default redirect target for `/`. */
export async function getDefaultProject(): Promise<ProjectSummary | null> {
  return db.project.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true, key: true, name: true },
  });
}
