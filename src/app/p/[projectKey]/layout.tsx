// Project layout. Validates the projectKey from URL exists; otherwise 404.
// Auth gate is handled by middleware, so we trust session presence here.
//
// Project pages (board / reports / sprints) each fetch their own data
// scoped by params.projectKey. This layout just guards access.

import { notFound } from "next/navigation";
import { getProjectByKey } from "@/lib/project";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectKey: string }>;
}) {
  const { projectKey } = await params;

  // 404 fast if the URL key doesn't resolve. Pages below assume the key
  // points to a real project.
  const project = await getProjectByKey(projectKey);
  if (!project) notFound();

  return <>{children}</>;
}
