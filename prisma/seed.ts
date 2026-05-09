// Seed script: realistic mid-sprint board for DevTrack.
// Per the design brief, content is meta — DevTrack tracking itself.
// 5 team members, ~30 tasks across 5 statuses, sample comments + events.

import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma, TaskStatus, Priority, TaskType, EventType } from "./generated/client/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const team = [
  { name: "Dheflo",    initials: "DH", hue: 245 },
  { name: "Sari",      initials: "SR", hue: 200 },
  { name: "Budi",      initials: "BU", hue: 145 },
  { name: "Alex",      initials: "AX", hue: 25  },
  { name: "Mira",      initials: "MR", hue: 290 },
];

type Seed = {
  title: string;
  status: TaskStatus;
  type: TaskType;
  priority: Priority;
  assignee: string; // initials
  description?: string;
  labels?: string[];
  estimate?: number;
  branchName?: string;
  prNumber?: number;
  prStatus?: string;
  /** When true, the task is uncommitted (sprintId=null) so it shows in the
   *  Sprints page Backlog pane. */
  backlog?: boolean;
};

const tasks: Seed[] = [
  // ── BACKLOG status, COMMITTED to active sprint (4) ──────────────────────
  { title: "Add GitHub OAuth login flow",         status: "BACKLOG", type: "FEATURE",  priority: "HIGH",   assignee: "SR", labels: ["auth"],            estimate: 6 },
  { title: "Code review checklist on review tasks", status: "BACKLOG", type: "FEATURE", priority: "MEDIUM", assignee: "AX", labels: ["review"],          estimate: 3 },
  { title: "Sprint planning view (drag from backlog)", status: "BACKLOG", type: "FEATURE", priority: "MEDIUM", assignee: "DH", labels: ["sprint"],     estimate: 5 },
  { title: "Mention autocomplete (@user) in comments", status: "BACKLOG", type: "FEATURE", priority: "LOW", assignee: "SR", labels: ["comments"],     estimate: 4 },

  // ── BACKLOG status, UNCOMMITTED (sprintId=null, future ideas) (8) ───────
  { title: "Implement task quick-capture (Cmd+K)",status: "BACKLOG", type: "FEATURE",  priority: "MEDIUM", assignee: "DH", labels: ["ux"],              estimate: 4, backlog: true },
  { title: "Activity feed page with filters",     status: "BACKLOG", type: "FEATURE",  priority: "MEDIUM", assignee: "MR", labels: ["activity"],        estimate: 8, backlog: true },
  { title: "Cycle-time chart on Reports page",    status: "BACKLOG", type: "FEATURE",  priority: "LOW",    assignee: "BU", labels: ["reports"],         estimate: 6, backlog: true },
  { title: "Add desktop notifications for mentions",   status: "BACKLOG", type: "FEATURE", priority: "LOW", assignee: "MR", labels: ["notifications"],estimate: 3, backlog: true },
  { title: "Bulk-edit selected tasks (shift-click)",   status: "BACKLOG", type: "FEATURE", priority: "LOW", assignee: "AX", labels: ["bulk"],          estimate: 5, backlog: true },
  { title: "Markdown rendering in task description",   status: "BACKLOG", type: "FEATURE", priority: "MEDIUM", assignee: "BU", labels: ["editor"],    estimate: 4, backlog: true },
  { title: "Refactor: extract Avatar variants to UI lib", status: "BACKLOG", type: "REFACTOR", priority: "LOW", assignee: "DH", labels: ["ui"],       estimate: 2, backlog: true },
  { title: "Investigate slow board fetch on >100 tasks",  status: "BACKLOG", type: "CHORE",   priority: "MEDIUM", assignee: "AX", labels: ["perf"],   estimate: 3, backlog: true },

  // ── TODO (5) ────────────────────────────────────────────────────────────
  { title: "Wire up GitHub webhook for PR linking", status: "TODO", type: "FEATURE", priority: "HIGH",   assignee: "SR", labels: ["git"],          estimate: 5, branchName: "feature/DTR-13-github-webhook" },
  { title: "Branch suggestion endpoint + copy button", status: "TODO", type: "FEATURE", priority: "MEDIUM", assignee: "DH", labels: ["git", "ux"], estimate: 2, branchName: "feature/DTR-14-branch-suggest" },
  { title: "Inline add-task form at bottom of column", status: "TODO", type: "FEATURE", priority: "MEDIUM", assignee: "MR", labels: ["board"],     estimate: 3 },
  { title: "Optimistic UI for status drag on board",   status: "TODO", type: "FEATURE", priority: "HIGH", assignee: "DH", labels: ["board", "perf"], estimate: 4 },
  { title: "Empty state copy across board surfaces",   status: "TODO", type: "CHORE",   priority: "LOW", assignee: "BU", labels: ["copy"],         estimate: 1 },

  // ── IN_PROGRESS (3) ─────────────────────────────────────────────────────
  {
    title: "Setup Postgres schema for Task model",
    status: "IN_PROGRESS", type: "FEATURE", priority: "HIGH",
    assignee: "DH", labels: ["schema", "db"], estimate: 4,
    description: "Initial Prisma schema for User, Project, Sprint, Task, Comment, TaskEvent, ReviewItem. Use cuid IDs, fractional position float for drag-drop ordering. Include indexes on (projectId, status, position) for board queries.",
    branchName: "feature/DTR-18-postgres-schema",
    prNumber: 7,
    prStatus: "open",
  },
  {
    title: "Build kanban board with @dnd-kit",
    status: "IN_PROGRESS", type: "FEATURE", priority: "HIGH",
    assignee: "DH", labels: ["board", "ui"], estimate: 8,
    description: "Five status columns. Drag-drop tasks between and within columns. Optimistic update, rollback on API failure. Keyboard accessible per @dnd-kit's KeyboardSensor.",
    branchName: "feature/DTR-19-board-dnd-kit",
  },
  {
    title: "Task detail side panel (slide from right)",
    status: "IN_PROGRESS", type: "FEATURE", priority: "MEDIUM",
    assignee: "SR", labels: ["panel", "ui"], estimate: 5,
    description: "Right side panel pushes board left when open (not overlay). Click card to open. Esc or click-outside to close. Properties click-to-edit inline.",
    branchName: "feature/DTR-20-task-panel",
  },

  // ── REVIEW (2) ──────────────────────────────────────────────────────────
  {
    title: "Sidebar navigation with project switcher",
    status: "REVIEW", type: "FEATURE", priority: "MEDIUM",
    assignee: "MR", labels: ["nav"], estimate: 4,
    branchName: "feature/DTR-21-sidebar",
    prNumber: 4,
    prStatus: "open",
  },
  {
    title: "Top bar with sprint selector + search",
    status: "REVIEW", type: "FEATURE", priority: "MEDIUM",
    assignee: "AX", labels: ["nav"], estimate: 3,
    branchName: "feature/DTR-22-topbar",
    prNumber: 5,
    prStatus: "open",
  },

  // ── DONE (8) ────────────────────────────────────────────────────────────
  { title: "Initialize Next.js 15 + App Router project",  status: "DONE", type: "CHORE",   priority: "HIGH",   assignee: "DH", labels: ["setup"],   estimate: 1 },
  { title: "Configure Tailwind v3 with custom tokens",     status: "DONE", type: "CHORE",   priority: "HIGH",   assignee: "DH", labels: ["setup", "tokens"], estimate: 2 },
  { title: "Define DESIGN.md (cool slate + steel-blue)",   status: "DONE", type: "CHORE",   priority: "HIGH",   assignee: "DH", labels: ["design"],  estimate: 2 },
  { title: "Define PRODUCT.md (Calm/approachable, Notion vibe)", status: "DONE", type: "CHORE", priority: "HIGH", assignee: "DH", labels: ["design"], estimate: 2 },
  { title: "Pick font stack (Geist sans + mono)",          status: "DONE", type: "CHORE",   priority: "MEDIUM", assignee: "DH", labels: ["typography"], estimate: 1 },
  { title: "Set up Prisma client singleton",                status: "DONE", type: "CHORE",   priority: "MEDIUM", assignee: "DH", labels: ["db"],     estimate: 1 },
  { title: "Set up project structure (app router conventions)", status: "DONE", type: "CHORE", priority: "MEDIUM", assignee: "DH", labels: ["setup"], estimate: 1 },
  { title: "Write Architecture decision: cuid vs uuid",     status: "DONE", type: "CHORE",   priority: "LOW",    assignee: "BU", labels: ["docs"],   estimate: 1 },
];

async function main() {
  console.log("→ Resetting tables…");
  await db.notification.deleteMany();
  await db.taskEvent.deleteMany();
  await db.comment.deleteMany();
  await db.reviewItem.deleteMany();
  await db.task.deleteMany();
  await db.sprint.deleteMany();
  await db.project.deleteMany();
  await db.user.deleteMany();

  console.log("→ Seeding team…");
  const users = await Promise.all(
    team.map((u) =>
      db.user.create({
        data: {
          name: u.name,
          initials: u.initials,
          hue: u.hue,
          email: `${u.initials.toLowerCase()}@devtrack.local`,
        },
      }),
    ),
  );
  const byInitials = Object.fromEntries(users.map((u) => [u.initials, u]));

  console.log("→ Seeding project + sprints (current + 3 past)…");
  const project = await db.project.create({
    data: {
      key: "DTR",
      name: "DevTrack v0.1",
      description:
        "Calm, fast task tracker for small dev teams. First craft pass — kanban board, sprints, reports.",
      docsUrl: "https://github.com/anggi/devtrack#readme",
      githubUrl: "https://github.com/anggi/devtrack",
    },
  });

  const now = new Date();

  // Sprint length: 10 days. Layout: Sprint -2 ── Sprint -1 ── Sprint 0 ── Sprint 1 (active).
  // "now" sits 5 days into Sprint 1.
  const sprintLengthDays = 10;
  const offsets = [
    { name: "Sprint -2", from: -35, to: -25 }, // ended 25d ago
    { name: "Sprint -1", from: -25, to: -15 },
    { name: "Sprint 0",  from: -15, to: -5 },
    { name: "Sprint 1",  from: -5,  to: +5,  active: true }, // ends in 5d
  ];

  const sprints = await Promise.all(
    offsets.map((o) => {
      const startsAt = new Date(now);
      startsAt.setDate(now.getDate() + o.from);
      startsAt.setHours(9, 0, 0, 0);
      const endsAt = new Date(now);
      endsAt.setDate(now.getDate() + o.to);
      endsAt.setHours(17, 0, 0, 0);
      return db.sprint.create({
        data: {
          projectId: project.id,
          name: o.name,
          startsAt,
          endsAt,
          isActive: o.active === true,
        },
      });
    }),
  );

  const sprint = sprints[3]; // active sprint

  console.log("→ Seeding tasks…");
  // Group tasks by status to assign positions cleanly.
  const byStatus = new Map<TaskStatus, Seed[]>();
  for (const t of tasks) {
    if (!byStatus.has(t.status)) byStatus.set(t.status, []);
    byStatus.get(t.status)!.push(t);
  }

  let counter = 1;
  const created: { id: string; number: number; status: TaskStatus; assigneeId: string }[] = [];

  for (const [status, list] of byStatus) {
    for (let i = 0; i < list.length; i++) {
      const seed = list[i];
      const assignee = byInitials[seed.assignee];
      const author = byInitials["DH"];

      const task = await db.task.create({
        data: {
          number: counter++,
          projectId: project.id,
          // Backlog-flag tasks have no sprint, so they appear in /sprints' Backlog pane.
          sprintId: seed.backlog ? null : sprint.id,
          title: seed.title,
          description: seed.description ?? null,
          status,
          priority: seed.priority,
          type: seed.type,
          labels: seed.labels ?? [],
          authorId: author.id,
          assigneeId: assignee?.id ?? null,
          estimateHours: seed.estimate ?? null,
          position: (i + 1) * 1024, // ample gap between adjacent tasks for inserts
          branchName: seed.branchName ?? null,
          prNumber: seed.prNumber ?? null,
          prStatus: seed.prStatus ?? null,
        },
      });

      created.push({ id: task.id, number: task.number, status, assigneeId: assignee?.id ?? "" });

      await db.taskEvent.create({
        data: {
          taskId: task.id,
          type: "CREATED",
          data: { status },
          actorId: author.id,
        },
      });
    }
  }

  console.log("→ Backfilling historic tasks across 3 past sprints (for Reports)…");
  // Each past sprint gets 6-9 DONE tasks with realistic cycle times and stage events.
  // Target medians (improving trend): Sprint -2: 3.5d, -1: 2.8d, 0: 3.1d (Sprint 1 is computed live).
  const historicConfigs = [
    {
      sprintIdx: 0, // Sprint -2
      titles: [
        "Initial scope research",
        "Define MVP boundary",
        "Pick auth strategy",
        "Evaluate ORM options",
        "Stack benchmark write-up",
        "Sketch information architecture",
      ],
      medianHoursTarget: 84, // ~3.5 days
    },
    {
      sprintIdx: 1, // Sprint -1
      titles: [
        "Stand up Postgres infra",
        "Wire up Prisma migrations",
        "Set up monorepo conventions",
        "Author CI pipeline",
        "Pick logging library",
        "Document deploy runbook",
        "Tune dev DX scripts",
      ],
      medianHoursTarget: 67, // ~2.8 days
    },
    {
      sprintIdx: 2, // Sprint 0
      titles: [
        "Design token spike",
        "Spike OKLCH palette generation",
        "Author DESIGN.md draft",
        "Audit accessibility baseline",
        "Tune Geist font loading",
        "Write component blueprint",
        "Spike sidebar collapse behavior",
        "Triage early UX critique notes",
      ],
      medianHoursTarget: 74, // ~3.1 days
    },
  ];

  // Pseudo-random with a fixed feel (deterministic enough for seed reproducibility).
  let rngSeed = 1337;
  const rand = () => {
    rngSeed = (rngSeed * 1103515245 + 12345) & 0x7fffffff;
    return rngSeed / 0x7fffffff;
  };
  const randRange = (lo: number, hi: number) => lo + rand() * (hi - lo);

  // Simulate a realistic cycle-time distribution: most tasks cluster around the
  // sprint's target median, ~10% are outliers (3-5x the median). Returns hours.
  const sampleCycleHours = (medianH: number) => {
    if (rand() < 0.1) return medianH * randRange(2.5, 4.5); // outlier
    return medianH * randRange(0.4, 1.6);
  };

  for (const cfg of historicConfigs) {
    const ps = sprints[cfg.sprintIdx];
    const sprintWindowMs = ps.endsAt.getTime() - ps.startsAt.getTime();

    for (const title of cfg.titles) {
      const assignee = users[Math.floor(rand() * users.length)];
      const author = byInitials["DH"];
      const cycleHours = sampleCycleHours(cfg.medianHoursTarget);
      const estimateHours = Math.max(1, Math.round(randRange(2, 8)));

      // Place CREATED somewhere in the first 60% of the sprint, leave room for cycle.
      const createdMsOffset = rand() * sprintWindowMs * 0.4;
      const createdAt = new Date(ps.startsAt.getTime() + createdMsOffset);

      // The task moves: TODO → IN_PROGRESS → REVIEW → DONE.
      // Distribute the cycle: 25% TODO, 50% IN_PROGRESS, 25% REVIEW.
      const todoStart = new Date(createdAt.getTime() + randRange(1, 6) * 3600 * 1000);
      const ipStart = new Date(todoStart.getTime() + cycleHours * 0.25 * 3600 * 1000);
      const reviewStart = new Date(ipStart.getTime() + cycleHours * 0.5 * 3600 * 1000);
      const doneAt = new Date(reviewStart.getTime() + cycleHours * 0.25 * 3600 * 1000);

      // Clamp doneAt to within sprint (skip task if it would land outside).
      if (doneAt > ps.endsAt) continue;

      const task = await db.task.create({
        data: {
          number: counter++,
          projectId: project.id,
          sprintId: ps.id,
          title,
          status: "DONE",
          priority: "MEDIUM",
          type: rand() < 0.3 ? "BUG" : rand() < 0.7 ? "FEATURE" : "CHORE",
          labels: [],
          authorId: author.id,
          assigneeId: assignee.id,
          estimateHours,
          position: counter * 1024,
          createdAt,
          updatedAt: doneAt,
        },
      });

      // Stage transitions, each as its own STATUS_CHANGED event.
      const transitions: Array<{ from: TaskStatus; to: TaskStatus; at: Date }> = [
        { from: "BACKLOG", to: "TODO", at: todoStart },
        { from: "TODO", to: "IN_PROGRESS", at: ipStart },
        { from: "IN_PROGRESS", to: "REVIEW", at: reviewStart },
        { from: "REVIEW", to: "DONE", at: doneAt },
      ];

      for (const tr of transitions) {
        await db.taskEvent.create({
          data: {
            taskId: task.id,
            type: "STATUS_CHANGED",
            data: { from: tr.from, to: tr.to },
            actorId: assignee.id,
            createdAt: tr.at,
          },
        });
      }
    }
  }

  // Backfill cycle events for the existing DONE tasks in current Sprint 1.
  // Reports computation reads STATUS_CHANGED event timestamps, so we just
  // generate the four-stage event chain inside the active sprint window.
  console.log("→ Backfilling status events for current-sprint DONE tasks…");
  const sprint1DoneTasks = created.filter((t) => t.status === "DONE");
  const activeSprint = sprints[3];
  const activeWindowMs = activeSprint.endsAt.getTime() - activeSprint.startsAt.getTime();
  for (const t of sprint1DoneTasks) {
    const cycleHours = sampleCycleHours(58); // ~2.4 days median for current sprint
    const createdMsOffset = rand() * activeWindowMs * 0.4;
    const cycleStart = new Date(activeSprint.startsAt.getTime() + createdMsOffset);
    const todoStart = new Date(cycleStart.getTime() + randRange(1, 4) * 3600 * 1000);
    const ipStart = new Date(todoStart.getTime() + cycleHours * 0.25 * 3600 * 1000);
    const reviewStart = new Date(ipStart.getTime() + cycleHours * 0.5 * 3600 * 1000);
    const doneAt = new Date(reviewStart.getTime() + cycleHours * 0.25 * 3600 * 1000);
    if (doneAt > now) continue;

    for (const tr of [
      { from: "BACKLOG" as TaskStatus, to: "TODO" as TaskStatus, at: todoStart },
      { from: "TODO" as TaskStatus, to: "IN_PROGRESS" as TaskStatus, at: ipStart },
      { from: "IN_PROGRESS" as TaskStatus, to: "REVIEW" as TaskStatus, at: reviewStart },
      { from: "REVIEW" as TaskStatus, to: "DONE" as TaskStatus, at: doneAt },
    ]) {
      await db.taskEvent.create({
        data: {
          taskId: t.id,
          type: "STATUS_CHANGED",
          data: { from: tr.from, to: tr.to },
          actorId: byInitials["DH"].id,
          createdAt: tr.at,
        },
      });
    }
  }

  console.log("→ Seeding sample comments & review items…");
  // Find the "Setup Postgres schema" task (in IN_PROGRESS) for richer detail.
  const schemaTask = created.find((t) => t.status === "IN_PROGRESS");
  if (schemaTask) {
    await db.comment.create({
      data: {
        taskId: schemaTask.id,
        authorId: byInitials["BU"].id,
        body: "Pakai cuid bukan uuid? Kompatibilitas dengan future migrations gimana?",
      },
    });
    await db.comment.create({
      data: {
        taskId: schemaTask.id,
        authorId: byInitials["DH"].id,
        body: "cuid lebih compact dan sortable. Kalau perlu migrate ke uuid nanti tinggal alter type, datanya valid.",
      },
    });
    await db.taskEvent.create({
      data: {
        taskId: schemaTask.id,
        type: "STATUS_CHANGED",
        data: { from: "TODO", to: "IN_PROGRESS" },
        actorId: byInitials["DH"].id,
      },
    });
  }

  // Add review items to a REVIEW-status task.
  const reviewTask = created.find((t) => t.status === "REVIEW");
  if (reviewTask) {
    const items = [
      "Tests passing",
      "No console.log",
      "Type-safe (no `any`)",
      "No hardcoded secrets",
      "Documentation updated",
      "Accessible (keyboard + focus visible)",
    ];
    for (let i = 0; i < items.length; i++) {
      await db.reviewItem.create({
        data: {
          taskId: reviewTask.id,
          label: items[i],
          done: i < 3,
          position: i,
        },
      });
    }
  }

  console.log("→ Backfilling Inbox notifications for current user (DH)…");
  // The first user is treated as "current user" everywhere in the MVP.
  const me = byInitials["DH"];

  // Past events tracker; create one notification per backfill scenario, with
  // varied timestamps so the Inbox shows realistic grouping (Today/Yesterday/Earlier).
  const day = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    return d;
  };

  // Pick tasks from different statuses to create varied notifications.
  const inboxScenarios = [
    // Today
    { offset: 0, hours: 1, type: "ASSIGNED" as const, taskNumber: tasks.length, actor: "SR", mention: false },
    { offset: 0, hours: 3, type: "COMMENT_ADDED" as const, taskNumber: 18, actor: "BU", mention: true, body: "Hey @dheflo, bisa cek schema-nya sebelum merge?" },
    { offset: 0, hours: 6, type: "STATUS_CHANGED" as const, taskNumber: 21, actor: "MR", mention: false, dataFromTo: { from: "TODO", to: "IN_PROGRESS" } },
    // Yesterday
    { offset: 1, hours: 5, type: "PR_LINKED" as const, taskNumber: 22, actor: "AX", mention: false, prNumber: 5 },
    { offset: 1, hours: 11, type: "PRIORITY_CHANGED" as const, taskNumber: 19, actor: "SR", mention: false, dataFromTo: { from: "MEDIUM", to: "HIGH" } },
    // Earlier this week
    { offset: 3, hours: 8, type: "COMMENT_ADDED" as const, taskNumber: 20, actor: "BU", mention: false, body: "Side panel slide-in feels great. Nice work." },
    { offset: 5, hours: 9, type: "STATUS_CHANGED" as const, taskNumber: 23, actor: "MR", mention: false, dataFromTo: { from: "REVIEW", to: "DONE" } },
  ];

  for (const s of inboxScenarios) {
    const task = created.find((t) => t.number === s.taskNumber);
    if (!task) continue;
    const actor = byInitials[s.actor];
    if (!actor) continue;

    const at = day(s.offset);
    at.setHours(at.getHours() - s.hours);

    let dataPayload: Prisma.InputJsonValue = {};
    if (s.type === "STATUS_CHANGED" || s.type === "PRIORITY_CHANGED") {
      dataPayload = s.dataFromTo ?? {};
    } else if (s.type === "PR_LINKED") {
      dataPayload = { prNumber: s.prNumber };
    } else if (s.type === "COMMENT_ADDED") {
      // Create a real comment so the link in inbox can resolve cleanly.
      const c = await db.comment.create({
        data: {
          taskId: task.id,
          authorId: actor.id,
          body: s.body!,
          createdAt: at,
        },
      });
      dataPayload = { commentId: c.id };
    } else if (s.type === "ASSIGNED") {
      dataPayload = { from: null, to: me.id };
    }

    const event = await db.taskEvent.create({
      data: {
        taskId: task.id,
        type: s.type,
        data: dataPayload,
        actorId: actor.id,
        createdAt: at,
      },
    });

    await db.notification.create({
      data: {
        eventId: event.id,
        recipientId: me.id,
        mention: s.mention,
        readAt: s.offset >= 5 ? at : null, // older items already read
        createdAt: at,
      },
    });
  }

  console.log(`✓ Seed complete. ${created.length} tasks, ${inboxScenarios.length} inbox items.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
