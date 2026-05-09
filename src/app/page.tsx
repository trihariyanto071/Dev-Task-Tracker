// Root '/' route. Server-side redirect: if signed in, send to the user's
// first project's board (or to /settings if no projects exist yet).
// Middleware redirects unauthenticated users to /login before this runs.

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDefaultProject } from "@/lib/project";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const project = await getDefaultProject();
  if (!project) {
    // No projects exist yet: send to Settings so the user can create one.
    redirect("/settings#projects");
  }

  redirect(`/p/${project.key}/board`);
}
