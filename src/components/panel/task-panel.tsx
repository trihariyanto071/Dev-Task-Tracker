// Task detail side panel. Slides from right via translateX (NOT width animation).
// Pushes board left (parent reduces max-width). Esc closes. Click-outside ignored
// — board interactions stay alive while the panel is open.

"use client";

import { useEffect, useState, useRef } from "react";
import {
  X,
  Copy,
  GitBranch,
  GitPullRequest,
  ArrowUpRight,
  Pencil,
  Plus,
  Check,
  ChevronDown,
} from "lucide-react";
import { cn, relativeTime, suggestBranch, branchTypeFor } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill, TypeTag, PriorityDot } from "@/components/ui/pill";
import { Skeleton } from "@/components/ui/skeleton";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import {
  taskCode,
  STATUS_LABEL,
  PRIORITY_LABEL,
  TYPE_LABEL,
  type TaskDetail,
} from "@/lib/types";

type Member = { id: string; name: string; initials: string; hue: number };

export function TaskPanel({
  task,
  loading,
  projectKey,
  team,
  authorId,
  onClose,
  onTaskUpdated,
}: {
  task: TaskDetail | null;
  loading: boolean;
  projectKey: string;
  team: Member[];
  authorId: string;
  onClose: () => void;
  onTaskUpdated: (t: TaskDetail) => void;
}) {
  // Esc to close.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside
      className={cn(
        // Mobile / tablet (<md): full-screen overlay above the board.
        "panel-shell fixed inset-0 z-40 flex w-full flex-col overflow-y-auto bg-bg animate-fade-in",
        // md+: side panel docked to the right, pushes the board.
        // 32rem at md (tablets / narrow laptops with panel open need every
        // pixel for the kanban), 36rem at lg+ (desktop has room to breathe;
        // description + properties grid reads better wider). Keep both
        // breakpoints in sync with the board calc in board-client.tsx.
        "md:relative md:inset-auto md:z-auto md:w-[32rem] lg:w-[36rem] md:shrink-0 md:border-l md:border-border md:animate-panel-in",
      )}
      role="dialog"
      aria-label="Task detail"
    >
      <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b border-border bg-bg px-3">
        {task && (
          <span className="text-2xs font-medium text-text-muted nums">
            {taskCode(projectKey, task.number)}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {task && (
            <IconButton
              label="Open in new tab"
              onClick={() => {
                const code = taskCode(projectKey, task.number);
                window.open(
                  `/p/${projectKey}/board?task=${code}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              }}
            >
              <ArrowUpRight size={14} />
            </IconButton>
          )}
          <IconButton label="Close panel" onClick={onClose}>
            <X size={14} />
          </IconButton>
        </div>
      </header>

      {loading || !task ? <PanelSkeleton /> : (
        <PanelBody
          task={task}
          projectKey={projectKey}
          team={team}
          authorId={authorId}
          onTaskUpdated={onTaskUpdated}
        />
      )}
    </aside>
  );
}

function PanelSkeleton() {
  return (
    <div className="space-y-4 p-5">
      <Skeleton className="h-7 w-3/4" />
      <Skeleton className="h-3 w-1/3" />
      <div className="space-y-2 pt-3">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-11/12" />
        <Skeleton className="h-3 w-9/12" />
      </div>
      <div className="space-y-2 pt-6">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  );
}

function PanelBody({
  task,
  projectKey,
  team,
  authorId,
  onTaskUpdated,
}: {
  task: TaskDetail;
  projectKey: string;
  team: Member[];
  authorId: string;
  onTaskUpdated: (t: TaskDetail) => void;
}) {
  const [title, setTitle] = useState(task.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [description, setDescription] = useState(task.description ?? "");
  const [editingDesc, setEditingDesc] = useState(false);
  const composerFocusRequest = useRef(0);
  const toast = useToast();

  // Sync when a new task is loaded.
  useEffect(() => {
    setTitle(task.title);
    setDescription(task.description ?? "");
  }, [task.id]);

  // Listen for keyboard-driven actions from BoardClient.
  useEffect(() => {
    const onFocusComment = () => {
      // Bump the request counter; CommentComposer reads it and refocuses on change.
      composerFocusRequest.current += 1;
      // Trigger a re-render by setting state via a tiny tick.
      window.dispatchEvent(
        new CustomEvent("devtrack:focus-comment-tick", {
          detail: { count: composerFocusRequest.current },
        }),
      );
    };
    const onEditTitle = () => setEditingTitle(true);
    window.addEventListener("devtrack:focus-comment", onFocusComment);
    window.addEventListener("devtrack:edit-title", onEditTitle);
    return () => {
      window.removeEventListener("devtrack:focus-comment", onFocusComment);
      window.removeEventListener("devtrack:edit-title", onEditTitle);
    };
  }, []);

  // External update sync: when the board (or another surface) updates THIS
  // task, refetch the detail so the panel doesn't show a stale status/etc.
  useEffect(() => {
    const onUpdated = async (e: Event) => {
      const detail = (e as CustomEvent<{ taskId: string }>).detail;
      if (!detail || detail.taskId !== task.id) return;
      try {
        const res = await fetch(
          `/api/tasks/by-code/${projectKey}/${task.number}`,
        );
        if (res.ok) {
          const fresh = (await res.json()) as TaskDetail;
          onTaskUpdated(fresh);
        }
      } catch {
        /* silent — next user action will reconcile */
      }
    };
    window.addEventListener("devtrack:task-updated", onUpdated);
    return () => window.removeEventListener("devtrack:task-updated", onUpdated);
  }, [task.id, task.number, projectKey, onTaskUpdated]);

  const branchSuggested =
    task.branchName ??
    suggestBranch(branchTypeFor(task.type), taskCode(projectKey, task.number), task.title);

  // Surface a per-field error toast on save failure. Editors don't keep
  // optimistic local state — the displayed value comes from `task` props,
  // which only update after a successful refetch — so failure naturally
  // "reverts" the visual. The toast is the missing user-facing signal.
  async function patch(data: Record<string, unknown>): Promise<boolean> {
    const fieldKey = Object.keys(data)[0] ?? "task";
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        toast.show({
          message: `Couldn't save ${fieldLabel(fieldKey)}. Try again.`,
          kind: "error",
        });
        return false;
      }
      const updated = await res.json();
      // Re-fetch detail to pick up event log.
      const detailRes = await fetch(
        `/api/tasks/by-code/${projectKey}/${task.number}`,
      );
      if (detailRes.ok) onTaskUpdated(await detailRes.json());
      else onTaskUpdated({ ...task, ...updated } as TaskDetail);
      return true;
    } catch {
      // Network error / fetch threw.
      toast.show({
        message: `Couldn't save ${fieldLabel(fieldKey)}. Check your connection.`,
        kind: "error",
      });
      return false;
    }
  }

  return (
    <div className="flex-1 px-5 py-4">
      {/* Title */}
      <div className="mb-3">
        {editingTitle ? (
          <textarea
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (title.trim() && title !== task.title) void patch({ title: title.trim() });
              setEditingTitle(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                (e.target as HTMLTextAreaElement).blur();
              } else if (e.key === "Escape") {
                setTitle(task.title);
                setEditingTitle(false);
              }
            }}
            rows={2}
            data-gramm="false"
            data-1p-ignore="true"
            suppressHydrationWarning
            className="w-full resize-none border-0 bg-transparent text-2xl font-semibold leading-tight text-text focus:outline-none"
          />
        ) : (
          <h1
            onClick={() => setEditingTitle(true)}
            className="cursor-text text-2xl font-semibold leading-tight text-text hover:text-text"
          >
            {task.title}
          </h1>
        )}
      </div>

      {/* Pills */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusPill status={task.status} label={STATUS_LABEL[task.status]} />
        <TypeTag type={task.type} label={TYPE_LABEL[task.type]} />
        <PriorityDot priority={task.priority} label={PRIORITY_LABEL[task.priority]} />
      </div>

      {/* Description */}
      <Section title="Description">
        {editingDesc ? (
          <textarea
            autoFocus
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={() => {
              if (description !== (task.description ?? "")) {
                void patch({ description: description || null });
              }
              setEditingDesc(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setDescription(task.description ?? "");
                setEditingDesc(false);
              }
            }}
            rows={5}
            placeholder="Add a description…"
            data-gramm="false"
            data-1p-ignore="true"
            suppressHydrationWarning
            className="w-full resize-y rounded border border-border bg-surface px-3 py-2 text-sm text-text focus:border-accent-ring focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingDesc(true)}
            className={cn(
              "block w-full cursor-text rounded border border-transparent px-0.5 py-1 text-left text-sm leading-relaxed",
              task.description ? "text-text" : "text-text-faint",
              "hover:bg-surface-2/40",
            )}
            style={{ maxWidth: "65ch" }}
          >
            {task.description || "Add a description…"}
          </button>
        )}
      </Section>

      {/* Properties */}
      <Section title="Properties">
        <dl className="grid grid-cols-[7rem_1fr] gap-y-1 text-xs">
          <Property label="Assignee">
            <AssigneeEditor
              current={task.assignee}
              team={team}
              onSave={(assigneeId) => patch({ assigneeId })}
            />
          </Property>
          <Property label="Reporter">
            <span className="inline-flex h-7 items-center gap-1.5 px-1.5 text-sm text-text">
              <Avatar size="xs" initials={task.author.initials} hue={task.author.hue} />
              {task.author.name}
            </span>
          </Property>
          <Property label="Estimate">
            <EstimateEditor
              current={task.estimateHours}
              onSave={(estimateHours) => patch({ estimateHours })}
            />
          </Property>
          <Property label="Due date">
            <DueDateEditor
              current={task.dueDate}
              onSave={(dueDate) => patch({ dueDate })}
            />
          </Property>
          <Property label="Labels">
            <LabelsEditor
              current={task.labels}
              onSave={(labels) => patch({ labels })}
            />
          </Property>
          <Property label="Updated">
            <span
              className="inline-flex h-7 items-center px-1.5 text-sm text-text-muted"
              suppressHydrationWarning
            >
              {relativeTime(task.updatedAt)}
            </span>
          </Property>
        </dl>
      </Section>

      {/* Git */}
      <Section title="Git">
        <BranchEditor
          current={task.branchName}
          fallback={branchSuggested}
          onSave={(branchName) => patch({ branchName })}
        />
        {task.prNumber && (
          <a
            href={task.prUrl ?? "#"}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex items-center gap-2 rounded border border-border bg-surface px-3 py-2 text-sm text-text hover:bg-surface-2 transition-colors duration-120 ease-out-quart"
          >
            <GitPullRequest size={14} className="text-status-done" />
            <span className="font-medium">#{task.prNumber}</span>
            <span className="truncate text-text-muted">
              {task.title}
            </span>
            <span className="ml-auto text-2xs font-medium text-status-done">
              {(task.prStatus ?? "open").toLowerCase()}
            </span>
          </a>
        )}
      </Section>

      {/* Review checklist (only when present) */}
      {task.reviewItems.length > 0 && (
        <Section title="Review checklist">
          <ul className="space-y-1">
            {task.reviewItems.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded px-1 py-1 text-sm text-text"
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  readOnly
                  className="h-3.5 w-3.5 rounded border-border accent-accent"
                />
                <span className={item.done ? "text-text-faint line-through" : ""}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Comments */}
      <Section title={`Comments (${task.comments.length})`}>
        <ul className="space-y-3">
          {task.comments.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <Avatar size="sm" initials={c.author.initials} hue={c.author.hue} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium text-text">{c.author.name}</span>
                  <span className="text-2xs text-text-faint" suppressHydrationWarning>
                    {relativeTime(c.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-text" style={{ maxWidth: "65ch" }}>
                  {c.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <CommentComposer
          taskId={task.id}
          authorId={authorId}
          onPosted={async () => {
            const detailRes = await fetch(
              `/api/tasks/by-code/${projectKey}/${task.number}`,
            );
            if (detailRes.ok) onTaskUpdated(await detailRes.json());
          }}
        />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h3 className="mb-2 text-2xs font-medium tracking-wide text-text-faint">
        {title}
      </h3>
      <div>{children}</div>
    </section>
  );
}

function Property({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

// ── Inline editors ─────────────────────────────────────────────────────────
//
// All editors share a "click to edit" pattern: read view shows current value
// inside a button-styled element (h-7 hover bg), click → reveal input,
// save on blur or Enter, revert on Esc. Save is async; while pending, we
// don't lock the UI — failures revert silently (the patch helper is fire-
// and-forget; a follow-up GET reconciles).

// Assignee: current avatar + name → click → dropdown with team + Unassigned.
function AssigneeEditor({
  current,
  team,
  onSave,
}: {
  current: { id: string; name: string; initials: string; hue: number } | null;
  team: Member[];
  // patch() returns Promise<boolean> for telemetry; editors don't need it.
  onSave: (assigneeId: string | null) => Promise<unknown> | void;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const id = window.setTimeout(() => {
      window.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded px-1.5 text-sm transition-colors duration-120 ease-out-quart",
          "hover:bg-surface-2",
          current ? "text-text" : "text-text-faint",
        )}
      >
        {current ? (
          <>
            <Avatar size="xs" initials={current.initials} hue={current.hue} />
            <span>{current.name}</span>
          </>
        ) : (
          <>
            <span
              aria-hidden
              className="h-4 w-4 rounded-full border border-dashed border-border"
            />
            <span>Unassigned</span>
          </>
        )}
        <ChevronDown size={11} className="ml-0.5 text-text-faint" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-20 mt-1 min-w-[12rem] overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in"
        >
          <ul className="max-h-64 overflow-y-auto py-1">
            <li>
              <button
                type="button"
                role="option"
                aria-selected={current === null}
                onClick={() => {
                  setOpen(false);
                  if (current !== null) void onSave(null);
                }}
                className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-text-muted hover:bg-surface-2 hover:text-text"
              >
                <span
                  aria-hidden
                  className="h-4 w-4 rounded-full border border-dashed border-border"
                />
                <span className="flex-1">Unassigned</span>
                {current === null && <Check size={11} className="text-accent" />}
              </button>
            </li>
            <li className="my-1 h-px bg-border-soft" aria-hidden />
            {team.map((m) => {
              const isSelected = current?.id === m.id;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setOpen(false);
                      if (!isSelected) void onSave(m.id);
                    }}
                    className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-text hover:bg-surface-2"
                  >
                    <Avatar size="xs" initials={m.initials} hue={m.hue} />
                    <span className="flex-1 truncate">{m.name}</span>
                    {isSelected && <Check size={11} className="text-accent" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

// Estimate: number of hours. Empty input clears (null).
function EstimateEditor({
  current,
  onSave,
}: {
  current: number | null;
  onSave: (estimateHours: number | null) => Promise<unknown> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState<string>(current?.toString() ?? "");

  useEffect(() => {
    setVal(current?.toString() ?? "");
  }, [current]);

  function commit() {
    const trimmed = val.trim();
    setEditing(false);
    if (trimmed === "") {
      if (current !== null) void onSave(null);
      return;
    }
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n < 0) {
      setVal(current?.toString() ?? "");
      return;
    }
    const rounded = Math.round(n);
    if (rounded === current) return;
    void onSave(rounded);
  }

  if (editing) {
    return (
      <input
        autoFocus
        type="number"
        min={0}
        step={1}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === "Escape") {
            setVal(current?.toString() ?? "");
            setEditing(false);
          }
        }}
        data-1p-ignore="true"
        data-gramm="false"
        className="h-7 w-20 rounded border border-accent-ring bg-bg px-1.5 text-sm text-text focus:outline-none nums"
        placeholder="hrs"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className={cn(
        "inline-flex h-7 items-center rounded px-1.5 text-sm transition-colors duration-120 ease-out-quart hover:bg-surface-2 nums",
        current !== null ? "text-text" : "text-text-faint",
      )}
    >
      {current !== null ? `${current}h` : "—"}
    </button>
  );
}

// Due date: HTML date input (YYYY-MM-DD). Empty clears (null).
function DueDateEditor({
  current,
  onSave,
}: {
  current: string | Date | null;
  onSave: (dueDate: string | null) => Promise<unknown> | void;
}) {
  const [editing, setEditing] = useState(false);
  const initialIso = current ? toIsoDate(current) : "";
  const [val, setVal] = useState<string>(initialIso);

  useEffect(() => {
    setVal(current ? toIsoDate(current) : "");
  }, [current]);

  function commit() {
    setEditing(false);
    const trimmed = val.trim();
    if (trimmed === "") {
      if (current !== null) void onSave(null);
      return;
    }
    const d = new Date(trimmed);
    if (Number.isNaN(d.getTime())) {
      setVal(initialIso);
      return;
    }
    const iso = d.toISOString();
    if (current && new Date(current).toISOString() === iso) return;
    void onSave(iso);
  }

  if (editing) {
    return (
      <input
        autoFocus
        type="date"
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            (e.target as HTMLInputElement).blur();
          } else if (e.key === "Escape") {
            setVal(initialIso);
            setEditing(false);
          }
        }}
        className="h-7 rounded border border-accent-ring bg-bg px-1.5 text-sm text-text focus:outline-none"
      />
    );
  }

  const display = current
    ? new Date(current).toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : null;

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className={cn(
        "inline-flex h-7 items-center rounded px-1.5 text-sm transition-colors duration-120 ease-out-quart hover:bg-surface-2",
        display ? "text-text" : "text-text-faint",
      )}
    >
      {display ?? "—"}
    </button>
  );
}

// Map PATCH body field keys → human-readable labels for the failure toast.
// Falls back to "task" so the toast always reads as a complete sentence.
function fieldLabel(key: string): string {
  const map: Record<string, string> = {
    title: "title",
    description: "description",
    priority: "priority",
    type: "type",
    assigneeId: "assignee",
    estimateHours: "estimate",
    dueDate: "due date",
    labels: "labels",
    branchName: "branch name",
    sprintId: "sprint",
  };
  return map[key] ?? "task";
}

function toIsoDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  // Local-date YYYY-MM-DD (date input expects this format, not ISO with TZ).
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Labels: chips with × to remove + a "+ Add label" affordance that becomes a
// text input on click. Submit on Enter, blur saves accumulated chips.
function LabelsEditor({
  current,
  onSave,
}: {
  current: string[];
  onSave: (labels: string[]) => Promise<unknown> | void;
}) {
  const [adding, setAdding] = useState(false);
  const [input, setInput] = useState("");

  function addLabel() {
    const t = input.trim();
    if (!t) {
      setAdding(false);
      setInput("");
      return;
    }
    if (current.includes(t)) {
      setInput("");
      return;
    }
    void onSave([...current, t]);
    setInput("");
    // Stay open for batch entry — Esc/blur exits.
  }

  function removeLabel(label: string) {
    void onSave(current.filter((l) => l !== label));
  }

  return (
    <div className="flex min-h-7 flex-wrap items-center gap-1 py-0.5">
      {current.map((l) => (
        <span
          key={l}
          className="group/chip inline-flex items-center gap-1 rounded-sm border border-border-soft bg-surface px-1.5 py-0.5 text-2xs text-text-muted"
        >
          <span>{l}</span>
          <button
            type="button"
            onClick={() => removeLabel(l)}
            aria-label={`Remove ${l}`}
            className="-mr-0.5 inline-flex h-3 w-3 items-center justify-center rounded text-text-faint opacity-0 transition-opacity duration-120 ease-out-quart hover:text-text group-hover/chip:opacity-100"
          >
            <X size={9} />
          </button>
        </span>
      ))}

      {adding ? (
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onBlur={() => {
            addLabel();
            setAdding(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addLabel();
            } else if (e.key === "Escape") {
              setInput("");
              setAdding(false);
            }
          }}
          placeholder="label…"
          data-1p-ignore="true"
          data-gramm="false"
          className="h-5 w-24 rounded-sm border border-accent-ring bg-bg px-1.5 text-2xs text-text focus:outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className={cn(
            "inline-flex h-5 items-center gap-0.5 rounded-sm border border-dashed border-border-soft px-1.5 text-2xs transition-colors duration-120 ease-out-quart hover:border-border hover:text-text",
            current.length === 0 ? "text-text-faint" : "text-text-muted",
          )}
        >
          <Plus size={9} />
          {current.length === 0 ? "Add label" : "Add"}
        </button>
      )}
    </div>
  );
}

// Branch: shows current branchName if set, otherwise the auto-suggested one.
// Pencil icon enters edit; Copy stays available in both modes.
function BranchEditor({
  current,
  fallback,
  onSave,
}: {
  current: string | null;
  fallback: string;
  onSave: (branchName: string | null) => Promise<unknown> | void;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState<string>(current ?? fallback);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setVal(current ?? fallback);
  }, [current, fallback]);

  function commit() {
    setEditing(false);
    const trimmed = val.trim();
    if (trimmed === "") {
      if (current !== null) void onSave(null);
      return;
    }
    if (trimmed === current) return;
    if (trimmed === fallback && current === null) return; // unchanged
    void onSave(trimmed);
  }

  const display = current ?? fallback;

  return (
    <div className="flex items-center gap-2 rounded border border-border bg-surface px-3 py-2">
      <GitBranch size={13} className="shrink-0 text-text-faint" />

      {editing ? (
        <input
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              (e.target as HTMLInputElement).blur();
            } else if (e.key === "Escape") {
              setVal(current ?? fallback);
              setEditing(false);
            }
          }}
          data-1p-ignore="true"
          data-gramm="false"
          spellCheck={false}
          className="flex-1 border-0 bg-transparent font-mono text-2xs text-text focus:outline-none"
        />
      ) : (
        <code className="flex-1 truncate font-mono text-2xs text-text">
          {display}
          {current === null && (
            <span className="ml-1.5 text-text-faint">(suggested)</span>
          )}
        </code>
      )}

      {!editing && (
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Edit branch name"
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs text-text-muted hover:bg-surface-2 hover:text-text"
        >
          <Pencil size={10} />
        </button>
      )}

      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(display);
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          } catch {/* */}
        }}
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <Copy size={11} />
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function CommentComposer({
  taskId,
  authorId,
  onPosted,
}: {
  taskId: string;
  authorId: string;
  onPosted: () => Promise<void>;
}) {
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();

  // Listen for the 'c' shortcut tick from PanelBody and focus.
  useEffect(() => {
    const onTick = () => {
      // Defer one frame so the panel is mounted/visible.
      requestAnimationFrame(() => ref.current?.focus());
    };
    window.addEventListener("devtrack:focus-comment-tick", onTick);
    return () =>
      window.removeEventListener("devtrack:focus-comment-tick", onTick);
  }, []);

  async function submit() {
    const t = body.trim();
    if (!t || pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorId, body: t }),
      });
      if (res.ok) {
        setBody("");
        await onPosted();
      } else {
        toast.show({ message: "Couldn't post comment.", kind: "error" });
      }
    } catch {
      toast.show({ message: "Couldn't post comment.", kind: "error" });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 rounded border border-border bg-surface px-2 py-2 focus-within:border-accent-ring">
      <textarea
        ref={ref}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
        }}
        rows={2}
        placeholder="Write a comment… @ to mention"
        data-gramm="false"
        data-1p-ignore="true"
        suppressHydrationWarning
        className="w-full resize-none border-0 bg-transparent text-sm text-text placeholder:text-text-faint focus:outline-none"
      />
      <div className="mt-1 flex items-center justify-between text-2xs text-text-faint">
        <span>
          <kbd className="font-medium nums">⌘ Enter</kbd> to post
        </span>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!body.trim() || pending}
          className={cn(
            "rounded px-2 py-1 text-2xs font-medium transition-colors duration-120 ease-out-quart",
            body.trim() && !pending
              ? "bg-accent text-bg hover:brightness-110"
              : "bg-surface-2 text-text-faint",
          )}
        >
          {pending ? "Posting…" : "Post"}
        </button>
      </div>
    </div>
  );
}
