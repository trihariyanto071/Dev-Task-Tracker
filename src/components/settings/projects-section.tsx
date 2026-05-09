// Settings > Projects. Per-row: name + key + counts, expand to edit name +
// description + docs URL + GitHub URL. New project at bottom (form expands
// inline). Delete/archive/members deferred.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ProjectRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  docsUrl: string | null;
  githubUrl: string | null;
  taskCount: number;
  sprintCount: number;
};

type EditableFields = {
  name: string;
  description: string | null;
  docsUrl: string | null;
  githubUrl: string | null;
};

export function ProjectsSection({ initialProjects }: { initialProjects: ProjectRow[] }) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectRow[]>(initialProjects);
  const [creating, setCreating] = useState(false);

  function handleCreated(p: { id: string; key: string; name: string }) {
    setProjects((prev) => [
      ...prev,
      {
        ...p,
        description: null,
        docsUrl: null,
        githubUrl: null,
        taskCount: 0,
        sprintCount: 0,
      },
    ]);
    setCreating(false);
    // Refresh server data so sidebar switcher etc reflects the new project.
    router.refresh();
  }

  function handleUpdated(updated: { id: string } & EditableFields) {
    setProjects((prev) =>
      prev.map((p) =>
        p.id === updated.id
          ? {
              ...p,
              name: updated.name,
              description: updated.description,
              docsUrl: updated.docsUrl,
              githubUrl: updated.githubUrl,
            }
          : p,
      ),
    );
    router.refresh();
  }

  return (
    <section id="projects">
      <header className="mb-6 flex items-center gap-3">
        <h2 className="text-base font-semibold text-text">Projects</h2>
        <span className="h-px flex-1 bg-border-soft" aria-hidden />
        <span className="text-2xs text-text-faint nums">
          {projects.length} {projects.length === 1 ? "project" : "projects"}
        </span>
      </header>

      <ul className="space-y-2">
        {projects.map((p) => (
          <li key={p.id}>
            <ProjectRowItem project={p} onUpdated={handleUpdated} />
          </li>
        ))}
      </ul>

      {creating ? (
        <CreateForm onCreated={handleCreated} onCancel={() => setCreating(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="mt-4 inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs text-text-muted hover:bg-surface-2 hover:text-text transition-colors duration-120 ease-out-quart"
        >
          <Plus size={13} />
          <span>New project</span>
        </button>
      )}
    </section>
  );
}

// ── Single row ───────────────────────────────────────────────────────────

function ProjectRowItem({
  project,
  onUpdated,
}: {
  project: ProjectRow;
  onUpdated: (p: { id: string } & EditableFields) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  // Has any metadata? Drives the muted "Add details" hint vs a real preview.
  const hasMeta = Boolean(project.description || project.docsUrl || project.githubUrl);

  return (
    <div className="rounded border border-border bg-surface">
      {/* Collapsed header — always visible. Click to expand into edit form. */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-3 text-left",
          "transition-colors duration-120 ease-out-quart hover:bg-surface-2",
          expanded && "border-b border-border-soft",
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-text">{project.name}</p>
          <p className="mt-0.5 text-2xs text-text-muted nums">
            <span className="font-mono">{project.key}</span>
            <span className="text-text-faint"> · </span>
            {project.taskCount} {project.taskCount === 1 ? "task" : "tasks"}
            <span className="text-text-faint"> · </span>
            {project.sprintCount} {project.sprintCount === 1 ? "sprint" : "sprints"}
            {!hasMeta && !expanded && (
              <>
                <span className="text-text-faint"> · </span>
                <span className="text-text-faint">No details yet</span>
              </>
            )}
          </p>
        </div>

        <ChevronDown
          size={14}
          className={cn(
            "shrink-0 text-text-faint transition-transform duration-200 ease-out-quart",
            expanded && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {expanded && (
        <EditPanel project={project} onSaved={(updated) => {
          onUpdated({ id: project.id, ...updated });
          setExpanded(false);
        }} onCancel={() => setExpanded(false)} />
      )}
    </div>
  );
}

// ── Edit panel ──────────────────────────────────────────────────────────

function EditPanel({
  project,
  onSaved,
  onCancel,
}: {
  project: ProjectRow;
  onSaved: (fields: EditableFields) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description ?? "");
  const [docsUrl, setDocsUrl] = useState(project.docsUrl ?? "");
  const [githubUrl, setGithubUrl] = useState(project.githubUrl ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick URL sanity check — server validates strictly, this is just to catch
  // typos before round-tripping.
  const docsUrlValid = docsUrl.trim() === "" || /^https?:\/\/\S+$/i.test(docsUrl.trim());
  const githubUrlValid =
    githubUrl.trim() === "" || /^https?:\/\/\S+$/i.test(githubUrl.trim());
  const nameValid = name.trim().length > 0;
  const canSave = nameValid && docsUrlValid && githubUrlValid && !pending;

  async function save() {
    if (!canSave) return;
    setPending(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        docsUrl: docsUrl.trim(),
        githubUrl: githubUrl.trim(),
      };
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldErrors = data?.error?.fieldErrors as
          | Record<string, string[]>
          | undefined;
        const msg =
          fieldErrors?.docsUrl?.[0] ??
          fieldErrors?.githubUrl?.[0] ??
          fieldErrors?.name?.[0] ??
          "Couldn't save.";
        setError(msg);
        return;
      }
      onSaved({
        name: payload.name,
        description: payload.description === "" ? null : payload.description,
        docsUrl: payload.docsUrl === "" ? null : payload.docsUrl,
        githubUrl: payload.githubUrl === "" ? null : payload.githubUrl,
      });
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <Field label="Name">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          data-1p-ignore="true"
          data-gramm="false"
          className="w-full rounded border border-border bg-bg px-3 py-1.5 text-sm text-text focus:border-accent-ring focus:outline-none"
        />
      </Field>

      <Field
        label="Description"
        hint="What this project is, who it's for. Shown above the board."
      >
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          data-1p-ignore="true"
          data-gramm="false"
          placeholder="e.g. Internal task tracker for the engineering team."
          className="w-full resize-y rounded border border-border bg-bg px-3 py-1.5 text-sm text-text placeholder:text-text-faint focus:border-accent-ring focus:outline-none"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Docs URL"
          hint="Notion, Linear, internal wiki — wherever the project's spec lives."
          error={!docsUrlValid ? "Must start with http:// or https://" : null}
        >
          <input
            value={docsUrl}
            onChange={(e) => setDocsUrl(e.target.value)}
            type="url"
            inputMode="url"
            placeholder="https://"
            data-1p-ignore="true"
            data-gramm="false"
            className={cn(
              "w-full rounded border bg-bg px-3 py-1.5 text-sm text-text placeholder:text-text-faint focus:outline-none",
              docsUrlValid
                ? "border-border focus:border-accent-ring"
                : "border-priority-high/60 focus:border-priority-high",
            )}
          />
        </Field>

        <Field
          label="GitHub URL"
          hint="Primary repo — used for branch suggestions."
          error={!githubUrlValid ? "Must start with http:// or https://" : null}
        >
          <input
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            type="url"
            inputMode="url"
            placeholder="https://github.com/org/repo"
            data-1p-ignore="true"
            data-gramm="false"
            className={cn(
              "w-full rounded border bg-bg px-3 py-1.5 text-sm text-text placeholder:text-text-faint focus:outline-none",
              githubUrlValid
                ? "border-border focus:border-accent-ring"
                : "border-priority-high/60 focus:border-priority-high",
            )}
          />
        </Field>
      </div>

      {error && <p className="text-2xs text-priority-high">{error}</p>}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex h-7 items-center rounded px-2.5 text-xs text-text-muted hover:bg-surface-2 hover:text-text transition-colors duration-120 ease-out-quart"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!canSave}
          className={cn(
            "inline-flex h-7 items-center rounded px-2.5 text-xs font-medium transition-[filter,background] duration-120 ease-out-quart",
            canSave
              ? "bg-accent text-bg hover:brightness-110"
              : "bg-surface-2 text-text-faint cursor-default",
          )}
        >
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-text-muted">{label}</span>
      <div className="mt-1">{children}</div>
      {error ? (
        <span className="mt-1 block text-2xs text-priority-high">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-2xs text-text-faint">{hint}</span>
      ) : null}
    </label>
  );
}

// ── Create form ─────────────────────────────────────────────────────────

function CreateForm({
  onCreated,
  onCancel,
}: {
  onCreated: (p: { id: string; key: string; name: string }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const keyValid = /^[A-Z]{2,5}$/.test(key);
  const nameValid = name.trim().length > 0;

  async function submit() {
    if (!keyValid || !nameValid || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), key }),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldErrors = data?.error?.fieldErrors as
          | Record<string, string[]>
          | undefined;
        const msg =
          fieldErrors?.key?.[0] ?? fieldErrors?.name?.[0] ?? "Couldn't create.";
        setError(msg);
        return;
      }
      onCreated(data);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 rounded border border-accent-ring bg-surface p-4">
      <header className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-text">New project</h3>
        <button
          type="button"
          aria-label="Cancel"
          onClick={onCancel}
          className="inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text"
        >
          <X size={13} />
        </button>
      </header>

      <div className="space-y-3">
        <label className="block">
          <span className="text-xs font-medium text-text-muted">Name</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Website Revamp"
            data-1p-ignore="true"
            data-gramm="false"
            className="mt-1 w-full rounded border border-border bg-surface-2/40 px-3 py-1.5 text-sm text-text focus:border-accent-ring focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-text-muted">Key</span>
          <input
            value={key}
            onChange={(e) =>
              setKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5))
            }
            placeholder="WEB"
            data-1p-ignore="true"
            data-gramm="false"
            className="mt-1 w-full rounded border border-border bg-surface-2/40 px-3 py-1.5 font-mono text-sm text-text focus:border-accent-ring focus:outline-none"
          />
          <span className="mt-1 block text-2xs text-text-faint">
            2-5 uppercase letters. Used in task IDs (e.g. {key || "WEB"}-42). Cannot be changed later.
          </span>
        </label>

        {error && <p className="text-2xs text-priority-high">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-7 items-center rounded px-2.5 text-xs text-text-muted hover:bg-surface-2 hover:text-text"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!keyValid || !nameValid || pending}
            className={cn(
              "inline-flex h-7 items-center rounded px-2.5 text-xs font-medium transition-colors duration-120 ease-out-quart",
              keyValid && nameValid && !pending
                ? "bg-accent text-bg hover:brightness-110"
                : "bg-surface-2 text-text-faint cursor-default",
            )}
          >
            {pending ? "Creating…" : "Create project"}
          </button>
        </div>
      </div>
    </div>
  );
}
