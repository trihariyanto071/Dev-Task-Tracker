// Inbox page — server component. Initial data fetched server-side, then
// InboxClient takes over with polling + read-state management.

import { Sidebar } from "@/components/sidebar";
import { InboxClient } from "@/components/inbox/inbox-client";
import { KeyboardProvider } from "@/components/palette/keyboard-provider";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { getTeam } from "@/lib/data";
import { getAllProjects, getDefaultProject } from "@/lib/project";
import type { InboxItem, InboxFilter } from "@/lib/inbox";
import type { Prisma } from "../../../prisma/generated/client/client";

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const sp = await searchParams;
  // Default to "all" — items don't vanish on refresh after auto-read.
  // Users opt into "Unread" filter explicitly when they want focus mode.
  const filter: InboxFilter =
    sp.filter === "unread" || sp.filter === "mentions" ? sp.filter : "all";

  const [session, defaultProject, projects, team] = await Promise.all([
    auth(),
    getDefaultProject(),
    getAllProjects(),
    getTeam(),
  ]);

  if (!session?.user) return null; // middleware redirected

  const me = { id: session.user.id };

  if (!defaultProject) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-8 text-center">
        <div className="max-w-md">
          <h1 className="mb-2 text-xl font-semibold text-text">Setup needed</h1>
          <p className="text-sm text-text-muted">
            Run the seed script: <code className="font-mono text-xs">npm run db:seed</code>
          </p>
        </div>
      </main>
    );
  }

  const where: Prisma.NotificationWhereInput = { recipientId: me.id };
  if (filter === "unread") where.readAt = null;
  if (filter === "mentions") where.mention = true;

  const [rawItems, unreadCount] = await Promise.all([
    db.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        event: {
          include: {
            actor: { select: { id: true, name: true, initials: true, hue: true } },
            task: {
              select: {
                id: true,
                number: true,
                title: true,
                project: { select: { key: true } },
              },
            },
          },
        },
      },
    }),
    db.notification.count({ where: { recipientId: me.id, readAt: null } }),
  ]);

  const items = rawItems as unknown as InboxItem[];

  return (
    <KeyboardProvider
      currentUser={{ id: me.id }}
      currentProject={{ id: defaultProject.id, name: defaultProject.name, key: defaultProject.key }}
      projects={projects}
    >
      <main className="flex h-screen overflow-hidden bg-bg text-text">
        <Sidebar
          activeProjectName={defaultProject.name}
          activeProjectKey={defaultProject.key}
          projects={projects}
          team={team}
          sessionUser={session.user}
        />
        <div className="flex-1 overflow-y-auto">
          <InboxClient
            initialItems={items}
            initialUnreadCount={unreadCount}
            filter={filter}
            recipientId={me.id}
          />
        </div>
      </main>
    </KeyboardProvider>
  );
}
